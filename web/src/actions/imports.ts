"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { memberImports, studentBranches } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, idOf, str, succeed, type ActionState } from "@/lib/action-state";
import { autoMap, IMPORT_FIELDS, parseCsv, type ColumnMapping } from "@/lib/csv";
import { logLine, sqlState } from "@/lib/db-error";
import { logActivity } from "@/lib/activity";
import { importRoster } from "@/lib/roster";
import { readRosterFile } from "@/lib/roster-file";

const MAX_BYTES = 15 * 1024 * 1024;

/** Step 1: store the file (as CSV text), detect columns, send the owner to the mapping review. */
export async function uploadRoster(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me?.isOwner) return fail("Only the platform owner can import rosters.");
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a CSV or Excel file.", { file: "Required" });
  if (file.size > MAX_BYTES) return fail("That file is larger than 15 MB.", { file: "Too large" });

  const saysXlsx = /\.xlsx$/i.test(file.name) || file.type.includes("spreadsheetml");
  const saysCsv = /\.csv$/i.test(file.name) || file.type.includes("csv") || file.type.includes("text");
  if (!saysXlsx && !saysCsv) {
    return fail("Only .csv and .xlsx files are supported. Export the roster from SAMIEEE as either.", { file: "Not a CSV or Excel file" });
  }

  const read = readRosterFile(new Uint8Array(await file.arrayBuffer()));
  if ("problem" in read) return fail(read.problem, { file: read.field });

  const db = await getDb();
  const branchId = idOf(fd, "branchId") || null;
  let importId: string;
  try {
    const [imp] = await db
      .insert(memberImports)
      .values({
        uploadedById: me.id,
        branchId,
        fileName: file.name,
        rawCsv: read.text,
        headers: read.headers,
        columnMapping: autoMap(read.headers),
        totalRows: read.rows.length,
        errors: read.errors.slice(0, 20),
      })
      .returning({ id: memberImports.id });
    importId = imp.id;
  } catch (err) {
    // The error itself carries the whole file, with everyone's details, so only its code is logged.
    const state = sqlState(err) ?? "";
    console.error(`[pilott] a roster file could not be saved: ${logLine(err)}`);
    // 22…: the text itself is the problem. 54…: it is too much for one row.
    return /^(22|54)/.test(state)
      ? fail("This file has characters in it that can't be saved. Open it in Excel, save a new copy as .xlsx, and upload that.", { file: "Can't be read" })
      : fail("The file could not be saved just now. Nothing was changed. Try again in a minute.");
  }
  redirect(`/owner/imports/${importId}`);
}

/** Step 2: apply the reviewed mapping, upsert the roster, link accounts, attach members to branches. */
export async function runImport(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me?.isOwner) return fail("Only the platform owner can import rosters.");
  const id = idOf(fd, "importId");
  const db = await getDb();
  const [imp] = await db.select().from(memberImports).where(eq(memberImports.id, id)).limit(1);
  if (!imp) return fail("Import not found.");
  if (imp.status === "completed") return fail("This import already ran.");
  if (!imp.rawCsv) return fail("The uploaded file is no longer available. Upload it again.");

  const mapping: ColumnMapping = {};
  for (const f of IMPORT_FIELDS) {
    const v = str(fd, `map.${f.key}`);
    mapping[f.key] = v && imp.headers.includes(v) ? v : null;
  }
  if (!mapping.memberNumber) {
    return fail("Map the IEEE member number column before running the import.", { "map.memberNumber": "Required" });
  }
  const branchId = idOf(fd, "branchId") || null;
  if (branchId) {
    const [b] = await db.select({ id: studentBranches.id }).from(studentBranches).where(eq(studentBranches.id, branchId)).limit(1);
    if (!b) return fail("That branch no longer exists.", { branchId: "Pick another" });
  }

  const { rows } = parseCsv(imp.rawCsv);
  const result = await importRoster(db, rows, mapping, { importId: imp.id, branchId, fullList: fd.get("fullList") === "on" });
  const now = new Date();

  await db
    .update(memberImports)
    .set({
      status: "completed",
      rawCsv: null,
      branchId,
      columnMapping: mapping,
      inserted: result.inserted,
      updated: result.updated,
      skipped: result.skipped,
      linkedAccounts: result.linkedAccounts,
      errors: result.errors,
      completedAt: now,
      updatedAt: now,
    })
    .where(eq(memberImports.id, imp.id));

  await logActivity(db, {
    branchId,
    actorUserId: me.id,
    action: "roster.imported",
    entityType: "import",
    entityId: imp.id,
    summary: `Roster import: ${result.inserted} new, ${result.updated} updated, ${result.skipped} skipped${result.nowUnpaid ? `, ${result.nowUnpaid} not on the list and now unpaid` : ""}`,
  });
  revalidatePath("/", "layout");
  return succeed(`Imported ${result.inserted + result.updated} members (${result.inserted} new, ${result.updated} updated).`);
}

export async function deleteImport(fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me?.isOwner) return fail("Not allowed.");
  const db = await getDb();
  await db.delete(memberImports).where(eq(memberImports.id, idOf(fd, "importId")));
  revalidatePath("/owner/imports");
  return succeed("Import removed.");
}

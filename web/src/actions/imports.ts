"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { memberImports, studentBranches } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, idOf, str, succeed, type ActionState } from "@/lib/action-state";
import { autoMap, decodeText, IMPORT_FIELDS, looksBinary, parseCsv, toCsv, type ColumnMapping } from "@/lib/csv";
import { readXlsx } from "@/lib/xlsx";
import { logActivity } from "@/lib/activity";
import { importRoster } from "@/lib/roster";

const MAX_BYTES = 15 * 1024 * 1024;

/** The database's own code for what went wrong; Drizzle puts the driver's error inside its own. */
function sqlState(err: unknown) {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.cause?.code ?? e?.code ?? "unknown";
}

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

  const bytes = new Uint8Array(await file.arrayBuffer());
  // What is inside decides, not the name: an .xlsx is a zip, and a zip starts with "PK".
  const isXlsx = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4;
  let text: string;
  let headers: string[];
  let rowCount: number;
  let errors: string[] = [];
  if (isXlsx) {
    let parsed: ReturnType<typeof readXlsx>;
    try {
      parsed = readXlsx(bytes);
    } catch {
      return fail("This Excel file can't be opened. It may be damaged. Open it in Excel, save a new copy as .xlsx, and upload that.", { file: "Can't be opened" });
    }
    headers = parsed.headers;
    rowCount = parsed.rows.length;
    text = toCsv(headers, parsed.rows);
  } else {
    text = decodeText(bytes);
    if (looksBinary(text)) return fail("This file is not a CSV or an Excel .xlsx file. Open it in Excel, save it as .xlsx, and upload that.", { file: "Not a CSV or Excel file" });
    const parsed = parseCsv(text);
    headers = parsed.headers;
    rowCount = parsed.rows.length;
    errors = parsed.errors;
  }
  if (!headers.length || !rowCount) return fail("The file has no rows. Check that the first line contains column headers.");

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
        rawCsv: text,
        headers,
        columnMapping: autoMap(headers),
        totalRows: rowCount,
        errors: errors.slice(0, 20),
      })
      .returning({ id: memberImports.id });
    importId = imp.id;
  } catch (err) {
    // The error itself carries the whole file, with everyone's details, so only its code is logged.
    const state = sqlState(err);
    console.error(`[pilott] a roster file could not be saved: ${state}`);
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
  const result = await importRoster(db, rows, mapping, { importId: imp.id, branchId });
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
    summary: `Roster import: ${result.inserted} new, ${result.updated} updated, ${result.skipped} skipped`,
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

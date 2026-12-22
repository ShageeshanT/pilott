"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { memberImports, studentBranches } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, idOf, str, succeed, type ActionState } from "@/lib/action-state";
import { autoMap, IMPORT_FIELDS, parseCsv, toCsv, type ColumnMapping } from "@/lib/csv";
import { readXlsx } from "@/lib/xlsx";
import { logActivity } from "@/lib/activity";
import { importRoster } from "@/lib/roster";

const MAX_BYTES = 15 * 1024 * 1024;

/** Step 1: store the file (as CSV text), detect columns, send the owner to the mapping review. */
export async function uploadRoster(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me?.isOwner) return fail("Only the platform owner can import rosters.");
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a CSV or Excel file.", { file: "Required" });
  if (file.size > MAX_BYTES) return fail("That file is larger than 15 MB.", { file: "Too large" });

  const isXlsx = /\.xlsx$/i.test(file.name) || file.type.includes("spreadsheetml");
  const isCsv = /\.csv$/i.test(file.name) || file.type.includes("csv") || file.type.includes("text");
  if (!isXlsx && !isCsv) {
    return fail("Only .csv and .xlsx files are supported. Export the roster from SAMIEEE as either.", { file: "Not a CSV or Excel file" });
  }

  let text: string;
  let headers: string[];
  let rowCount: number;
  let errors: string[] = [];
  if (isXlsx) {
    let parsed: ReturnType<typeof readXlsx>;
    try {
      parsed = readXlsx(await file.arrayBuffer());
    } catch (err) {
      return fail(`Could not read the workbook: ${err instanceof Error ? err.message : "unknown error"}`, { file: "Unreadable" });
    }
    headers = parsed.headers;
    rowCount = parsed.rows.length;
    text = toCsv(headers, parsed.rows);
  } else {
    text = await file.text();
    const parsed = parseCsv(text);
    headers = parsed.headers;
    rowCount = parsed.rows.length;
    errors = parsed.errors;
  }
  if (!headers.length || !rowCount) return fail("The file has no rows. Check that the first line contains column headers.");

  const db = await getDb();
  const branchId = idOf(fd, "branchId") || null;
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
  redirect(`/owner/imports/${imp.id}`);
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
  const result = await importRoster(db, rows, mapping, { importId: imp.id, branchId, keepRaw: true });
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

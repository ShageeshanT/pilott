import Link from "next/link";
import { FileSpreadsheet, Trash2, Upload } from "lucide-react";
import { deleteImport, uploadRoster } from "@/actions/imports";
import { listBranches } from "@/data/branches";
import { listImports } from "@/data/owner";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime, fullName } from "@/lib/utils";

export const metadata = { title: "Roster imports" };

export default async function ImportsPage() {
  const [imports, branches] = await Promise.all([listImports(50), listBranches()]);
  return (
    <>
      <PageHeader eyebrow="Platform" title="Roster imports" description="Upload the weekly SAMIEEE export. Existing members are updated by member number; new ones are added; paid / unpaid is refreshed." />
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2 animate-fade-up">
          <CardHeader title="Upload a roster" description="The SAMIEEE “Detailed View” export works as-is, in Excel or CSV. You confirm the columns next." icon={<FileSpreadsheet />} />
          <ActionForm action={uploadRoster} silent>
            <CardContent className="space-y-4 pt-0">
              <FormError />
              <Field name="file" label="File" hint="Up to 15 MB. .xlsx or .csv.">
                <Input
                  type="file"
                  accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  required
                  className="h-auto py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-primary-bg file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-primary-text"
                />
              </Field>
              <Field name="branchId" label="Rows belong to" hint="Used when a row has no student-branch column to match on. The SAMIEEE branch export usually leaves it blank.">
                <Select defaultValue={branches.length === 1 ? branches[0].id : ""}>
                  <option value="">Match by IEEE code / school name only</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </CardContent>
            <CardFooter>
              <SubmitButton pendingText="Uploading…" variant="gradient" pill>
                <Upload /> Upload and review
              </SubmitButton>
            </CardFooter>
          </ActionForm>
        </Card>

        <Card className="lg:col-span-3 animate-fade-up stagger-1">
          <CardHeader title="History" />
          {imports.length ? (
            <Table>
              <THead>
                <TR>
                  <TH>File</TH>
                  <TH>Status</TH>
                  <TH>Result</TH>
                  <TH>By</TH>
                  <TH>When</TH>
                  <TH />
                </TR>
              </THead>
              <TBody>
                {imports.map(({ imp, uploader }) => (
                  <TR key={imp.id}>
                    <TD>
                      <Link href={`/owner/imports/${imp.id}`} className="font-semibold hover:text-primary-text">
                        {imp.fileName}
                      </Link>
                      <div className="text-xs text-ink-muted">{imp.totalRows} rows</div>
                    </TD>
                    <TD>
                      <Badge color={imp.status === "completed" ? "mint" : imp.status === "failed" ? "rose" : "amber"}>{imp.status}</Badge>
                    </TD>
                    <TD className="text-ink-secondary">{imp.status === "completed" ? `${imp.inserted} new · ${imp.updated} updated · ${imp.skipped} skipped · ${imp.linkedAccounts} linked` : "Needs review"}</TD>
                    <TD className="text-ink-secondary">{uploader ? fullName(uploader) : "—"}</TD>
                    <TD className="text-ink-muted">{formatDateTime(imp.completedAt ?? imp.createdAt)}</TD>
                    <TD className="text-right">
                      <ConfirmButton action={deleteImport} payload={{ importId: imp.id }} confirm="Remove this import record? Member rows stay." variant="ghost" size="icon-sm" aria-label="Delete">
                        <Trash2 />
                      </ConfirmButton>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState icon={<FileSpreadsheet />} title="No uploads yet" description="The initial SLIIT roster was seeded from the bundled file. Upload the next weekly export here." />
          )}
        </Card>
      </div>
    </>
  );
}

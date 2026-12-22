import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { runImport } from "@/actions/imports";
import { listBranches } from "@/data/branches";
import { getImport } from "@/data/owner";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Checkbox, Select } from "@/components/ui/input";
import { PageHeader, StatCard } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { IMPORT_FIELDS, parseCsv } from "@/lib/csv";
import { getDb } from "@/db/client";
import { countLeftOut } from "@/lib/roster";
import { formatDateTime, pluralize } from "@/lib/utils";
import { requireOwner } from "@/lib/auth";

export default async function ImportDetailPage(props: PageProps<"/owner/imports/[id]">) {
  await requireOwner();
  const { id } = await props.params;
  const [imp, branches] = await Promise.all([getImport(id), listBranches()]);
  if (!imp) notFound();

  if (imp.status === "completed") {
    return (
      <>
        <PageHeader
          eyebrow="Roster import"
          title={imp.fileName}
          description={`Completed ${formatDateTime(imp.completedAt)}`}
          actions={
            <ButtonLink href="/owner/members">
              Open registry
            </ButtonLink>
          }
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="New members" value={imp.inserted} tone="success" icon={<CheckCircle2 />} />
          <StatCard label="Updated" value={imp.updated} />
          <StatCard label="Skipped rows" value={imp.skipped} tone={imp.skipped ? "warning" : "default"} />
          <StatCard label="Accounts verified" value={imp.linkedAccounts} tone="primary" />
        </div>
        {imp.errors.length ? (
          <Card className="mt-6">
            <CardHeader title="Skipped rows" description="Rows without a member number or with a duplicate number were skipped." />
            <CardContent className="pt-0">
              <ul className="list-inside list-disc space-y-1 text-sm text-ink-secondary">
                {imp.errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}
        <Card className="mt-6">
          <CardHeader title="Column mapping used" />
          <CardContent className="grid gap-2 pt-0 sm:grid-cols-2">
            {IMPORT_FIELDS.map((f) => (
              <div key={f.key} className="flex items-center justify-between rounded-2xl px-3 py-2 text-sm bg-raised/60">
                <span className="text-ink-secondary">{f.label}</span>
                <span className="font-semibold">{imp.columnMapping[f.key] ?? <span className="font-normal text-ink-muted">—</span>}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </>
    );
  }

  const rows = imp.rawCsv ? parseCsv(imp.rawCsv).rows : [];
  const preview = rows.slice(0, 5);
  const listOf = imp.branchId ?? (branches.length === 1 ? branches[0].id : null);
  const leftOut = listOf ? await countLeftOut(await getDb(), listOf, rows, imp.columnMapping.memberNumber) : null;
  // With this many missing it is more likely to be a part of the list than the whole of it.
  const many = !!leftOut && leftOut.missing * 4 > leftOut.paid;
  const mapping = imp.columnMapping;

  return (
    <>
      <PageHeader eyebrow="Roster import" title="Review the columns" description={`${imp.fileName} · ${imp.totalRows} rows. We guessed the columns; fix anything that looks wrong, then run the import.`} />
      <ActionForm action={runImport} silent className="space-y-4">
        <input type="hidden" name="importId" value={imp.id} />
        <Card>
          <CardHeader title="Columns" description="Only the member number is required. Everything else improves matching and the profiles." />
          <CardContent className="grid gap-4 pt-0 sm:grid-cols-2 lg:grid-cols-3">
            <FormError className="sm:col-span-2 lg:col-span-3" />
            {IMPORT_FIELDS.map((f) => (
              <Field key={f.key} name={`map.${f.key}`} label={f.label} optional={!f.required}>
                <Select defaultValue={mapping[f.key] ?? ""}>
                  <option value="">— Not in this file —</option>
                  {imp.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </Select>
              </Field>
            ))}
            <Field name="branchId" label="Unmatched rows belong to" hint="Rows that cannot be matched by IEEE code or school name go here." className="sm:col-span-2 lg:col-span-3">
              <Select defaultValue={imp.branchId ?? (branches.length === 1 ? branches[0].id : "")}>
                <option value="">Leave unmatched</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </Field>
            {leftOut?.missing === 0 ? null : (
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-raised/70 p-4 sm:col-span-2 lg:col-span-3">
                <Checkbox name="fullList" defaultChecked={!!leftOut && !many} className="mt-0.5" />
                <span className="min-w-0 text-[13.5px]">
                  <span className="font-semibold">This is the branch&apos;s full member list</span>
                  <span className="mt-0.5 block text-[13px] text-ink-secondary">
                    {leftOut ? `${pluralize(leftOut.missing, "paid member")} in Pilott ${leftOut.missing === 1 ? "is" : "are"} not on it.` : "Some paid members in Pilott may not be on it."} They stay, and show as unpaid until a list has them again.
                    {many ? " That is a lot of people: leave this off if the file is only a part of the list." : ""}
                  </span>
                </span>
              </label>
            )}
          </CardContent>
          <CardFooter className="justify-between">
            <div className="flex flex-wrap gap-2 text-xs text-ink-muted">{imp.errors.length ? <Badge color="amber">{imp.errors.length} parse warnings</Badge> : <Badge color="mint">Parsed cleanly</Badge>}</div>
            <SubmitButton pendingText="Importing…" variant="gradient">
              Run import
            </SubmitButton>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader title="Preview" description="First five rows exactly as they appear in the file." />
          <Table className="min-w-[900px]">
            <THead>
              <TR>
                {imp.headers.map((h) => (
                  <TH key={h}>{h}</TH>
                ))}
              </TR>
            </THead>
            <TBody>
              {preview.map((row, i) => (
                <TR key={i}>
                  {imp.headers.map((h) => (
                    <TD key={h} className="max-w-56 truncate text-ink-secondary">
                      {row[h] || <span className="text-ink-muted">—</span>}
                    </TD>
                  ))}
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      </ActionForm>
    </>
  );
}

export const metadata = { title: "Roster import" };

import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ExternalLink, ShieldCheck, Trash2 } from "lucide-react";
import { addBranchAdmin, deleteBranch, removeBranchAdmin } from "@/actions/owner";
import { getDb } from "@/db/client";
import { roleAssignments, users } from "@/db/schema";
import { branchStats, getBranchById } from "@/data/branches";
import { userColumnsWithEmail } from "@/data/people";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { PageHeader, StatCard } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { amplifyAuthEnabled } from "@/lib/auth-mode";
import { BRANCH_POSITIONS } from "@/lib/constants";
import { fullName } from "@/lib/utils";
import { requireOwner } from "@/lib/auth";

export default async function OwnerBranchPage(props: PageProps<"/owner/branches/[id]">) {
  await requireOwner();
  const { id } = await props.params;
  const branch = await getBranchById(id);
  if (!branch) notFound();
  const db = await getDb();
  const byLink = amplifyAuthEnabled();
  const [stats, admins] = await Promise.all([
    branchStats(branch.id),
    db
      .select({ role: roleAssignments, user: userColumnsWithEmail })
      .from(roleAssignments)
      .innerJoin(users, eq(users.id, roleAssignments.userId))
      .where(and(eq(roleAssignments.scopeType, "branch"), eq(roleAssignments.scopeId, branch.id), eq(roleAssignments.role, "excom"))),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Branch"
        title={branch.name}
        description={[branch.university, branch.ieeeCode].filter(Boolean).join(" · ") || "No university or IEEE code set yet."}
        actions={
          <>
            <ButtonLink href={`/b/${branch.slug}/settings`} variant="outline">
              Settings
            </ButtonLink>
            <ButtonLink href={`/b/${branch.slug}`} variant="gradient">
              Open workspace <ExternalLink />
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="IEEE members (roster)" value={stats.roster.total} hint={`${stats.roster.paid} paid · ${stats.roster.unpaid} unpaid`} tone="primary" icon={<ShieldCheck />} />
        <StatCard label="Accounts" value={stats.accounts.total} hint={`${stats.accounts.verified} verified`} />
        <StatCard label="Chapters" value={stats.chapters} />
        <StatCard label="Open tasks" value={stats.openTasks} hint={`${stats.upcomingEvents} upcoming events`} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title="SB ExCom" description="The Student Branch executive committee manages chapters, teams, events and people." />
          <CardContent className="space-y-1 pt-0">
            {admins.length ? (
              admins.map(({ role, user }) => (
                <div key={role.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-hover">
                  <Avatar user={user} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/u/${user.handle ?? user.id}`} className="block truncate py-1 text-sm font-semibold hover:text-primary-text touch:py-2.5">
                      {fullName(user)}
                    </Link>
                    <div className="truncate text-xs text-ink-muted">{user.email}</div>
                  </div>
                  {role.positionTitle ? <Badge color="indigo">{role.positionTitle}</Badge> : null}
                  <ConfirmButton action={removeBranchAdmin} payload={{ branchId: branch.id, userId: user.id }} confirm={`Remove ${fullName(user)} from the ExCom? They stay in the branch as a volunteer.`} variant="ghost" size="icon-sm" aria-label="Remove seat">
                    <Trash2 />
                  </ConfirmButton>
                </div>
              ))
            ) : (
              <p className="px-2 py-4 text-sm text-ink-secondary">No ExCom yet. Add the Chair on the right.</p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Add to the SB ExCom" description={byLink ? "An existing account by email, or a new one: we email them a link to choose a password." : "An existing account by email, or a new one with a temporary password."} />
          <ActionForm action={addBranchAdmin} resetOnSuccess>
            <input type="hidden" name="branchId" value={branch.id} />
            <CardContent className="space-y-4 pt-0">
              <FormError />
              <Field name="adminEmail" label="Email">
                <Input type="email" required />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field name="adminFirstName" label="First name" hint="For new accounts.">
                  <Input />
                </Field>
                <Field name="adminLastName" label="Last name">
                  <Input />
                </Field>
              </div>
              {byLink ? null : (
                <Field name="adminPassword" label="Temporary password" hint="Only for new accounts.">
                  <Input type="text" autoComplete="off" />
                </Field>
              )}
              <Field name="positionTitle" label="Position" optional>
                <Select defaultValue="">
                  <option value="">No title</option>
                  {BRANCH_POSITIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </Select>
              </Field>
            </CardContent>
            <CardFooter>
              <SubmitButton pendingText="Adding…">Add to ExCom</SubmitButton>
            </CardFooter>
          </ActionForm>
        </Card>
      </div>

      <Card className="mt-6 border-danger-bg">
        <CardHeader title="Danger zone" description="Deleting a branch removes its chapters, teams, events and tasks. Accounts and roster rows are kept." />
        <CardContent className="pt-0">
          <ConfirmButton action={deleteBranch} payload={{ branchId: branch.id }} confirm={`Delete "${branch.name}" and all of its data? This cannot be undone.`} variant="danger">
            <Trash2 /> Delete branch
          </ConfirmButton>
        </CardContent>
      </Card>
    </>
  );
}

export const metadata = { title: "Branch" };

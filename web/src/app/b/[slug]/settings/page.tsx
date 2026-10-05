import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { Award, UserPlus } from "lucide-react";
import { getDb } from "@/db/client";
import { roleAssignments, users } from "@/db/schema";
import { branchPeopleOptions, publicUserColumns } from "@/data/people";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { AppointDialog } from "@/components/features/appoint-dialog";
import { BillingCard } from "@/components/features/billing-card";
import { RemoveRoleButton } from "@/components/features/role-buttons";
import { getBranchSubscription } from "@/lib/billing";
import { getBranchContext } from "@/lib/branch-context";
import { polarState } from "@/lib/polar";
import { formatDate, fullName } from "@/lib/utils";
import { BranchSettingsForm } from "./settings-form";

export default async function SettingsPage({ params, searchParams }: PageProps<"/b/[slug]/settings">) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await getBranchContext(slug);
  if (!ctx.isAdmin) redirect(ctx.base);
  const { branch } = ctx;
  const db = await getDb();
  const billing = polarState();
  const [officers, people, subscription] = await Promise.all([
    db
      .select({ role: roleAssignments, user: publicUserColumns })
      .from(roleAssignments)
      .innerJoin(users, eq(users.id, roleAssignments.userId))
      .where(and(eq(roleAssignments.scopeType, "branch"), eq(roleAssignments.scopeId, branch.id), eq(roleAssignments.role, "excom"))),
    branchPeopleOptions(branch.id),
    billing === "off" ? null : getBranchSubscription(branch.id),
  ]);

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <BranchSettingsForm branch={branch} />
        </div>
        <Card className="lg:col-span-2">
          <CardHeader
            title="Student Branch ExCom"
            description="Chair, Vice Chair, Secretary… The ExCom manages the whole branch."
            icon={<Award />}
            actions={
              <AppointDialog
                mode="branch"
                branchId={branch.id}
                people={people}
                trigger={
                  <Button size="sm">
                    <UserPlus /> Appoint
                  </Button>
                }
              />
            }
          />
          <CardContent className="space-y-1 pt-0">
            {officers.length ? (
              officers.map(({ role, user: u }) => (
                <div key={role.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-hover">
                  <Avatar user={u} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/u/${u.handle ?? u.id}`} className="block truncate text-sm font-semibold hover:text-primary-text">
                      {fullName(u)}
                    </Link>
                    <div className="truncate text-xs text-ink-muted">{role.termStart || role.termEnd ? `${formatDate(role.termStart)} – ${formatDate(role.termEnd)}` : u.email}</div>
                  </div>
                  <Badge color="indigo">{role.positionTitle ?? "ExCom"}</Badge>
                  {u.id !== ctx.user.id || ctx.user.isOwner ? (
                    <RemoveRoleButton assignmentId={role.id} label="Remove from ExCom" confirm={`Remove ${fullName(u)} from the ExCom? They stay in the branch as a volunteer.`} />
                  ) : null}
                </div>
              ))
            ) : (
              <p className="px-2 py-4 text-sm text-ink-secondary">No ExCom seats yet. Appoint the Chair first.</p>
            )}
          </CardContent>
        </Card>
      </div>
      {/* Until payments are connected there is nothing for the ExCom to do here. */}
      {billing !== "off" ? (
        <BillingCard
          branchId={branch.id}
          state={billing}
          subscription={subscription}
          notice={sp.billing === "success" ? "Payment received. Access updates as soon as Polar confirms the subscription." : null}
        />
      ) : null}
    </>
  );
}

export const metadata = { title: "Branch settings" };

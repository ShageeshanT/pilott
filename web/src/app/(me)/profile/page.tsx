import { eq } from "drizzle-orm";
import { BadgeCheck, ShieldAlert, Sparkles } from "lucide-react";
import { reverifyMembership } from "@/actions/auth";
import { changePassword, updateProfile } from "@/actions/profile";
import { getDb } from "@/db/client";
import { ieeeMembers } from "@/db/schema";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireUser } from "@/lib/auth";
import { MEMBERSHIP_STATUS_COLORS, MEMBERSHIP_STATUS_LABELS } from "@/lib/constants";
import { formatRelative } from "@/lib/utils";

export const metadata = { title: "Edit profile" };

export default async function ProfilePage(props: PageProps<"/profile">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const notice = typeof sp.notice === "string" ? sp.notice : null;
  const db = await getDb();
  const member = user.ieeeMemberId ? (await db.select().from(ieeeMembers).where(eq(ieeeMembers.id, user.ieeeMemberId)).limit(1))[0] : null;
  const paid = user.memberStatus === "active";

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Edit profile"
        description="What other members see when they open your profile."
        actions={
          <ButtonLink href={`/u/${user.handle ?? user.id}`} variant="outline" pill>
            View my profile
          </ButtonLink>
        }
      />
      {notice ? (
        <div className="mb-6 flex gap-3 rounded-[var(--radius-card)] border border-warning-bg bg-warning-soft px-4 py-3 text-sm text-warning-dark animate-fade-in">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-1">
          <Card className="animate-fade-up">
            <CardContent className="flex flex-col items-center py-8 text-center">
              <Avatar user={user} size="2xl" />
              <div className="mt-4 font-display text-xl font-bold">
                {user.firstName} {user.lastName}
              </div>
              <div className="text-sm text-ink-muted">{user.handle ? `@${user.handle}` : user.email}</div>
              <div className="mt-4">
                {user.verifiedAt ? (
                  <Badge color={paid ? "mint" : "amber"} size="md">
                    <BadgeCheck /> {paid ? "Verified · paid member" : "Verified · membership unpaid"}
                  </Badge>
                ) : (
                  <Badge color="zinc" size="md">
                    Not verified yet
                  </Badge>
                )}
              </div>
              {paid ? <p className="mt-3 max-w-xs text-xs text-ink-muted">The ring around your photo shows everyone your IEEE membership is active this year.</p> : null}
            </CardContent>
          </Card>

          <Card className="animate-fade-up stagger-1">
            <CardHeader title="IEEE membership" description={member ? `Linked to member ${member.memberNumber}` : "Link your account to the IEEE roster."} />
            <CardContent className="pt-0">
              {member ? (
                <dl className="space-y-2.5 text-sm">
                  <Row label="Status">
                    <Badge color={MEMBERSHIP_STATUS_COLORS[member.status]} dot>
                      {MEMBERSHIP_STATUS_LABELS[member.status]}
                    </Badge>
                  </Row>
                  <Row label="Grade">{member.grade ?? "—"}</Row>
                  <Row label="Paid through">{member.paidThrough ?? "—"}</Row>
                  {member.program ? <Row label="Programme">{member.program}</Row> : null}
                  <Row label="Roster updated">{formatRelative(member.lastSeenAt)}</Row>
                </dl>
              ) : (
                <ActionForm action={reverifyMembership} className="space-y-3">
                  <FormError />
                  <p className="text-sm text-ink-secondary">We look for your email on the roster first. If your IEEE account uses a different email, add your member number.</p>
                  <Field name="memberNumber" label="IEEE member number" optional>
                    <Input defaultValue={user.ieeeMemberNumber ?? ""} inputMode="numeric" placeholder="e.g. 100804391" />
                  </Field>
                  <SubmitButton variant="secondary" pendingText="Checking…">
                    <Sparkles /> Verify now
                  </SubmitButton>
                </ActionForm>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <Card className="animate-fade-up stagger-1">
            <CardHeader title="Profile" description="Name, handle and the line under it." />
            <ActionForm action={updateProfile}>
              <CardContent className="space-y-4 pt-0">
                <FormError />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field name="firstName" label="First name">
                    <Input defaultValue={user.firstName} required />
                  </Field>
                  <Field name="lastName" label="Last name">
                    <Input defaultValue={user.lastName} required />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field name="handle" label="Handle" hint="Your profile lives at /u/your-handle.">
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-muted">@</span>
                      <Input defaultValue={user.handle ?? ""} className="pl-8" pattern="[a-zA-Z0-9-]{3,30}" />
                    </div>
                  </Field>
                  <Field name="avatarUrl" label="Photo URL" optional hint="Link to a square image.">
                    <Input defaultValue={user.avatarUrl ?? ""} type="url" placeholder="https://…" />
                  </Field>
                </div>
                <Field name="headline" label="Headline" optional hint="One line, e.g. “Program Team Lead · Software Engineering 2027”.">
                  <Input defaultValue={user.headline ?? ""} maxLength={120} />
                </Field>
                <Field name="bio" label="About" optional>
                  <Textarea defaultValue={user.bio ?? ""} rows={4} maxLength={1500} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field name="degreeProgram" label="Programme" optional>
                    <Input defaultValue={user.degreeProgram ?? ""} placeholder="Software Engineering" />
                  </Field>
                  <Field name="graduationYear" label="Graduation year" optional>
                    <Input defaultValue={user.graduationYear ?? ""} inputMode="numeric" placeholder="2027" />
                  </Field>
                  <Field name="university" label="University" optional>
                    <Input defaultValue={user.university ?? ""} />
                  </Field>
                  <Field name="phone" label="Phone" optional>
                    <Input defaultValue={user.phone ?? ""} type="tel" />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field name="linkedinUrl" label="LinkedIn" optional>
                    <Input defaultValue={user.linkedinUrl ?? ""} type="url" placeholder="https://linkedin.com/in/…" />
                  </Field>
                  <Field name="githubUrl" label="GitHub" optional>
                    <Input defaultValue={user.githubUrl ?? ""} type="url" placeholder="https://github.com/…" />
                  </Field>
                  <Field name="twitterUrl" label="X (Twitter)" optional>
                    <Input defaultValue={user.twitterUrl ?? ""} type="url" placeholder="https://x.com/…" />
                  </Field>
                  <Field name="instagramUrl" label="Instagram" optional>
                    <Input defaultValue={user.instagramUrl ?? ""} type="url" placeholder="https://instagram.com/…" />
                  </Field>
                  <Field name="websiteUrl" label="Website" optional className="sm:col-span-2">
                    <Input defaultValue={user.websiteUrl ?? ""} type="url" />
                  </Field>
                </div>
              </CardContent>
              <CardFooter>
                <SubmitButton pendingText="Saving…">Save profile</SubmitButton>
              </CardFooter>
            </ActionForm>
          </Card>

          <Card className="animate-fade-up stagger-2">
            <CardHeader title="Password" />
            <ActionForm action={changePassword} resetOnSuccess>
              <CardContent className="grid gap-4 pt-0 sm:grid-cols-3">
                <FormError className="sm:col-span-3" />
                <Field name="currentPassword" label="Current password">
                  <PasswordInput autoComplete="current-password" required />
                </Field>
                <Field name="newPassword" label="New password">
                  <PasswordInput autoComplete="new-password" required minLength={8} />
                </Field>
                <Field name="confirmPassword" label="Confirm">
                  <PasswordInput autoComplete="new-password" required />
                </Field>
              </CardContent>
              <CardFooter>
                <SubmitButton variant="outline" pendingText="Updating…">
                  Change password
                </SubmitButton>
              </CardFooter>
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

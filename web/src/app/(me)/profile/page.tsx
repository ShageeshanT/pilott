import { eq } from "drizzle-orm";
import { BadgeCheck, ShieldAlert, Trash2 } from "lucide-react";
import { reverifyMembership } from "@/actions/auth";
import { changePassword, deleteAccount, updateProfile } from "@/actions/profile";
import { getDb } from "@/db/client";
import { ieeeMembers } from "@/db/schema";
import { AvatarUpload } from "@/components/features/avatar-upload";
import { avatarFields } from "@/components/ui/avatar";
import { SocialFields } from "@/components/features/social-fields";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Edit profile" };

export default async function ProfilePage(props: PageProps<"/profile">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const notice = typeof sp.notice === "string" ? sp.notice : null;
  const db = await getDb();
  const member = user.ieeeMemberId ? (await db.select().from(ieeeMembers).where(eq(ieeeMembers.id, user.ieeeMemberId)).limit(1))[0] : null;
  const paid = user.memberStatus === "active";
  // Accounts created through Google have no Pilott password: nothing to change, and deleting asks for the email instead.
  const google = !user.passwordHash;

  return (
    <>
      <PageHeader
        title="Edit profile"
        actions={
          <ButtonLink href={`/u/${user.handle ?? user.id}`} variant="outline" size="sm">
            View profile
          </ButtonLink>
        }
      />
      {notice ? (
        <div className="mb-4 flex gap-2.5 rounded-[var(--radius-card)] bg-warning-soft px-3.5 py-2.5 text-[12.5px] text-warning-dark animate-fade-in">
          <ShieldAlert className="mt-px size-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[17rem_1fr]">
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-6 text-center">
              <AvatarUpload user={avatarFields(user)} size="xl" />
              {user.verifiedAt ? (
                <span className="inline-flex items-center gap-1.5 rounded-2xl bg-primary-soft px-2.5 py-1 text-[12px] font-medium text-primary-text">
                  <BadgeCheck className="size-3.5" /> Verified{paid && member?.paidThrough ? ` · paid ${member.paidThrough}` : paid ? "· paid" : "· unpaid"}
                </span>
              ) : (
                <span className="rounded-2xl px-2.5 py-1 text-[12px] font-medium text-ink-muted bg-raised/60">Not verified yet</span>
              )}
            </CardContent>
          </Card>

          {!member ? (
            <Card>
              <CardHeader title="Get verified" description="We look for your email on the IEEE roster. If your IEEE account uses another email, add your member number." />
              <ActionForm action={reverifyMembership}>
                <CardContent className="space-y-3 pt-0">
                  <FormError />
                  <Field name="memberNumber" label="IEEE member number" optional>
                    <Input defaultValue={user.ieeeMemberNumber ?? ""} inputMode="numeric" placeholder="e.g. 100804391" />
                  </Field>
                  <SubmitButton variant="secondary" size="sm" pendingText="Checking…" className="w-full">
                    Verify now
                  </SubmitButton>
                </CardContent>
              </ActionForm>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          <Card>
            <ActionForm action={updateProfile}>
              <CardHeader title="Profile" />
              <CardContent className="space-y-3.5 pt-0">
                <FormError />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field name="firstName" label="First name">
                    <Input defaultValue={user.firstName} required />
                  </Field>
                  <Field name="lastName" label="Last name">
                    <Input defaultValue={user.lastName} required />
                  </Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field name="handle" label="Username">
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-ink-muted">@</span>
                      <Input defaultValue={user.handle ?? ""} className="pl-7" pattern="[a-zA-Z0-9-]{3,30}" />
                    </div>
                  </Field>
                  <Field name="headline" label="One line about you">
                    <Input defaultValue={user.headline ?? ""} maxLength={120} placeholder="Software Engineering · Publicity team" />
                  </Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
                  <Field name="degreeProgram" label="Programme">
                    <Input defaultValue={user.degreeProgram ?? ""} placeholder="Software Engineering" />
                  </Field>
                  <Field name="graduationYear" label="Graduating">
                    <Input defaultValue={user.graduationYear ?? ""} inputMode="numeric" placeholder="2028" maxLength={4} />
                  </Field>
                </div>
                <Field name="bio" label="About">
                  <Textarea defaultValue={user.bio ?? ""} rows={3} maxLength={1500} />
                </Field>
                <div className="pt-1">
                  <div className="mb-2 text-[12.5px] font-semibold">Your handles</div>
                  <SocialFields values={{ linkedinUrl: user.linkedinUrl, githubUrl: user.githubUrl, twitterUrl: user.twitterUrl, instagramUrl: user.instagramUrl, websiteUrl: user.websiteUrl }} />
                </div>
              </CardContent>
              <CardFooter>
                <SubmitButton pendingText="Saving…">Save</SubmitButton>
              </CardFooter>
            </ActionForm>
          </Card>

          {google ? (
            <Card>
              <div className="flex items-center gap-3 px-4 py-3">
                <span className="text-[14px] font-semibold">Sign-in</span>
                <span className="ml-auto text-[12.5px] text-ink-muted">With Google, as {user.email}. There is no separate Pilott password.</span>
              </div>
            </Card>
          ) : (
          <Card>
            <details className="group">
              <summary className="flex cursor-pointer select-none items-center justify-between px-4 py-3 text-[14px] font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
                Change password
                <span className="text-[12px] font-medium text-ink-muted group-open:hidden">Show</span>
              </summary>
              <ActionForm action={changePassword} resetOnSuccess>
                <CardContent className="grid gap-3 pt-0 sm:grid-cols-3">
                  <FormError className="sm:col-span-3" />
                  <Field name="currentPassword" label="Current">
                    <PasswordInput autoComplete="current-password" required />
                  </Field>
                  <Field name="newPassword" label="New">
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
            </details>
          </Card>
          )}

          <Card>
            <details className="group">
              <summary className="flex cursor-pointer select-none items-center justify-between px-4 py-3 text-[14px] font-semibold text-danger-dark marker:content-none [&::-webkit-details-marker]:hidden">
                Delete account
                <span className="text-[12px] font-medium text-ink-muted group-open:hidden">Show</span>
              </summary>
              {user.isOwner ? (
                <CardContent className="pt-0 text-[13px] text-ink-secondary">This is the Student Branch account the branch runs on, so it cannot delete itself. Other accounts can be deleted from People.</CardContent>
              ) : (
                <ActionForm action={deleteAccount}>
                  <CardContent className="space-y-3 pt-0">
                    <FormError />
                    <p className="text-[13px] text-ink-secondary">This signs you out everywhere and removes your profile, seats and team memberships. Events and tasks you touched stay, without your name. It cannot be undone.</p>
                    {google ? (
                      <Field name="confirmEmail" label={`Type ${user.email} to confirm`}>
                        <Input type="email" autoComplete="off" required className="sm:max-w-xs" />
                      </Field>
                    ) : (
                      <Field name="password" label="Your password, to confirm">
                        <PasswordInput autoComplete="current-password" required className="sm:max-w-xs" />
                      </Field>
                    )}
                  </CardContent>
                  <CardFooter>
                    <SubmitButton variant="danger" pendingText="Deleting…">
                      <Trash2 /> Delete my account
                    </SubmitButton>
                  </CardFooter>
                </ActionForm>
              )}
            </details>
          </Card>
        </div>
      </div>
    </>
  );
}

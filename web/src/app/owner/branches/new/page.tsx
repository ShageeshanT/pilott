import { createBranch } from "@/actions/owner";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireOwner } from "@/lib/auth";
import { amplifyAuthEnabled } from "@/lib/auth-mode";
import { BRANCH_POSITIONS } from "@/lib/constants";

export const metadata = { title: "Register a branch" };

export default async function NewBranchPage() {
  await requireOwner();
  const byLink = amplifyAuthEnabled();
  return (
    <>
      <PageHeader title="Register a branch" />
      <ActionForm action={createBranch} className="grid gap-4 lg:grid-cols-5" silent>
        <Card className="lg:col-span-3">
          <CardHeader title="Branch" description="How the branch appears to members and how roster rows are matched to it." />
          <CardContent className="space-y-4 pt-0">
            <FormError />
            <Field name="name" label="Branch name">
              <Input placeholder="IEEE Student Branch of SLIIT" required />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="university" label="University">
                <Input placeholder="Sri Lanka Institute of Information Technology" />
              </Field>
              <Field name="slug" label="URL slug" optional hint="Lowercase, e.g. sliit. Generated from the name if empty.">
                <Input placeholder="sliit" pattern="[a-z0-9\-]*" />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="ieeeCode" label="IEEE student branch code" optional hint="e.g. STB10361. Used to match roster rows exactly.">
                <Input placeholder="STB10361" />
              </Field>
              <Field name="registryMatch" label="Roster name aliases" optional hint="Comma-separated. Matched against the roster's student branch / school columns.">
                <Input placeholder="Sri Lanka Institute of Information Technology, SLIIT" />
              </Field>
            </div>
            <Field name="websiteUrl" label="Website" optional>
              <Input type="url" placeholder="https://ieee.sliit.lk" />
            </Field>
            <Field name="description" label="Description" optional>
              <Textarea rows={3} />
            </Field>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="First admin" description={byLink ? "Existing account by email, or a new one: we email them a link to choose a password." : "Existing account by email, or a new one with a temporary password."} />
          <CardContent className="space-y-4 pt-0">
            <Field name="adminEmail" label="Admin email">
              <Input type="email" required placeholder="chair@my.sliit.lk" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="adminFirstName" label="First name">
                <Input />
              </Field>
              <Field name="adminLastName" label="Last name">
                <Input />
              </Field>
            </div>
            {byLink ? null : (
              <Field name="adminPassword" label="Temporary password" hint="Only needed for a new account. Share it with the admin; they can change it later.">
                <Input type="text" autoComplete="off" minLength={8} />
              </Field>
            )}
            <Field name="positionTitle" label="Position" optional>
              <Select defaultValue="Chair">
                {BRANCH_POSITIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </Field>
          </CardContent>
          <CardFooter>
            <ButtonLink href="/owner/branches" variant="ghost">
              Cancel
            </ButtonLink>
            <SubmitButton pendingText="Creating…">Create branch</SubmitButton>
          </CardFooter>
        </Card>
      </ActionForm>
    </>
  );
}

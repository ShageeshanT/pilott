"use client";

import { useRouter } from "next/navigation";
import { updateBranch } from "@/actions/owner";
import type { StudentBranch } from "@/db/schema";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

export function BranchSettingsForm({ branch }: { branch: StudentBranch }) {
  const router = useRouter();
  return (
    <Card className="animate-fade-up">
      <ActionForm
        action={updateBranch}
        onSuccess={(s) => {
          if (s.data?.slug && s.data.slug !== branch.slug) router.push(`/b/${s.data.slug}/settings`);
        }}
      >
        <input type="hidden" name="branchId" value={branch.id} />
        <CardHeader title="Branch profile" />
        <CardContent className="space-y-4 pt-0">
          <FormError />
          <Field name="name" label="Branch name">
            <Input defaultValue={branch.name} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="university" label="University">
              <Input defaultValue={branch.university ?? ""} />
            </Field>
            <Field name="slug" label="URL slug" hint="Changing this changes every link to the branch.">
              <Input defaultValue={branch.slug} pattern="[a-z0-9-]+" required />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="ieeeCode" label="IEEE student branch code" optional hint="Roster rows with this code attach to the branch.">
              <Input defaultValue={branch.ieeeCode ?? ""} placeholder="STB10361" />
            </Field>
            <Field name="registryMatch" label="Roster name aliases" optional hint="Comma-separated names matched against the roster's school column.">
              <Input defaultValue={branch.registryMatch ?? ""} placeholder="Sri Lanka Institute of Information Technology, SLIIT" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="websiteUrl" label="Website" optional>
              <Input type="url" defaultValue={branch.websiteUrl ?? ""} />
            </Field>
            <Field name="logoUrl" label="Logo URL" optional>
              <Input type="url" defaultValue={branch.logoUrl ?? ""} />
            </Field>
          </div>
          <Field name="description" label="Description" optional>
            <Textarea defaultValue={branch.description ?? ""} rows={3} />
          </Field>
        </CardContent>
        <CardFooter>
          <SubmitButton pendingText="Saving…">Save settings</SubmitButton>
        </CardFooter>
      </ActionForm>
    </Card>
  );
}

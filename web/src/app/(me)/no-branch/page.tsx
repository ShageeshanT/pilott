import { Building2 } from "lucide-react";
import { listBranches } from "@/data/branches";
import { FormError } from "@/components/ui/action-form";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SubmitButton } from "@/components/ui/submit-button";
import { removalState } from "@/data/rejoin";
import { Notice } from "@/components/ui/notice";
import { requireUser } from "@/lib/auth";
import { JoinRedirect } from "./join-redirect";

export const metadata = { title: "Join a branch" };

export default async function NoBranchPage() {
  // Session first: it makes the page dynamic before any query, so a build never opens the database here.
  const user = await requireUser();
  const branches = await listBranches();
  const only = branches.length === 1 ? branches[0] : null;
  const state = only ? await removalState(only.id, user) : null;
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Join your student branch" />
      <Card>
        <CardHeader title={only ? only.name : "Pick a branch"} icon={<Building2 />} />
        <JoinRedirect>
          <CardContent className="pt-0">
            <FormError />
            {only ? (
              <>
                <input type="hidden" name="branchId" value={only.id} />
                {state ? (
                  <Notice tone="warning" title={state === "asked" ? "The SB ExCom has your request" : "An officer removed you from this branch"}>
                    {state === "asked" ? "Once they let you back in, this page opens the branch." : "You can ask to come back, and the SB ExCom decides."}
                  </Notice>
                ) : (
                  <p className="text-sm text-ink-secondary">{only.description ?? "You will join as a volunteer."}</p>
                )}
              </>
            ) : (
              <Field name="branchId" label="Student branch">
                <Select required defaultValue="">
                  <option value="" disabled>
                    {branches.length ? "Choose a branch" : "No branches registered yet"}
                  </option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </CardContent>
          <CardFooter>
            <SubmitButton disabled={!branches.length || state === "asked"} variant="gradient">
              <Building2 /> {state === "asked" ? "Waiting for an answer" : state ? "Ask to come back" : "Join"}
            </SubmitButton>
          </CardFooter>
        </JoinRedirect>
      </Card>
    </div>
  );
}

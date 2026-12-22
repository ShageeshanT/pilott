"use client";

import { addToTeam } from "@/actions/roles";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { pluralize } from "@/lib/utils";

export type TeamOption = { id: string; name: string; kind: "standing" | "event" };

export function AddToTeamDialog({ people, teams, onClose, onAdded }: { people: { id: string; name: string }[]; teams: TeamOption[]; onClose: () => void; onAdded: () => void }) {
  const groups = [
    { label: "Standing teams", teams: teams.filter((t) => t.kind === "standing") },
    { label: "Event teams", teams: teams.filter((t) => t.kind === "event") },
  ].filter((g) => g.teams.length);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={`Add ${people.length === 1 ? people[0].name : pluralize(people.length, "person", "people")} to a team`} description="Team members can add and move tasks. Leads can also manage the team.">
        <ActionForm
          action={addToTeam}
          className="space-y-4"
          onSuccess={() => {
            onAdded();
            onClose();
          }}
        >
          {people.map((p) => (
            <input key={p.id} type="hidden" name="userId" value={p.id} />
          ))}
          <FormError />
          <Field name="teamId" label="Team" hint={groups.length ? undefined : "There are no teams yet. Create one on the Teams page first."}>
            <Select required defaultValue="">
              <option value="" disabled>
                Choose a team
              </option>
              {groups.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field name="role" label="Role in team">
            <Select defaultValue="member">
              <option value="member">Team member</option>
              <option value="lead">Team lead</option>
            </Select>
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton pendingText="Adding…" disabled={!groups.length}>
              Add to team
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

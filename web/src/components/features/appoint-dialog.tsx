"use client";

import * as React from "react";
import { UserPlus } from "lucide-react";
import { assignBranchOfficer, assignChapterOfficer } from "@/actions/roles";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { BRANCH_POSITIONS, CHAPTER_POSITIONS } from "@/lib/constants";
import { fullName } from "@/lib/utils";

export type PersonOption = { id: string; firstName: string; lastName: string; email: string };
export type ChapterOption = { id: string; name: string };

/**
 * Appoint someone as a branch officer (admin) or chapter officer (manager).
 * Controlled or uncontrolled: pass `open`/`onOpenChange` to drive it from a menu.
 */
export function AppointDialog({
  mode,
  branchId,
  chapterId,
  chapters = [],
  people,
  presetUserId,
  trigger,
  open,
  onOpenChange,
}: {
  mode: "branch" | "chapter";
  branchId: string;
  chapterId?: string;
  chapters?: ChapterOption[];
  people: PersonOption[];
  presetUserId?: string;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [innerOpen, setInnerOpen] = React.useState(false);
  const isOpen = open ?? innerOpen;
  const setOpen = onOpenChange ?? setInnerOpen;
  const positions = mode === "branch" ? BRANCH_POSITIONS : CHAPTER_POSITIONS;
  const preset = presetUserId ? people.find((p) => p.id === presetUserId) : undefined;
  const needsChapterPick = mode === "chapter" && !chapterId;

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent
        title={mode === "branch" ? "Appoint to the ExCom" : "Appoint a chapter officer"}
        description={
          mode === "branch"
            ? "ExCom officers get admin access to the whole branch."
            : "Chapter officers get manager access to that chapter, its teams and its events."
        }
      >
        <ActionForm
          action={mode === "branch" ? assignBranchOfficer : assignChapterOfficer}
          className="space-y-4"
          onSuccess={() => setOpen(false)}
          key={String(isOpen)}
        >
          <input type="hidden" name="branchId" value={branchId} />
          {chapterId ? <input type="hidden" name="chapterId" value={chapterId} /> : null}
          <FormError />
          {needsChapterPick ? (
            <Field name="chapterId" label="Chapter">
              <Select required defaultValue="">
                <option value="" disabled>
                  Choose a chapter
                </option>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          <Field name="userId" label="Person">
            {preset ? (
              <div>
                <input type="hidden" name="userId" value={preset.id} />
                <Input name="" value={`${fullName(preset)} · ${preset.email}`} readOnly />
              </div>
            ) : (
              <Select required defaultValue="">
                <option value="" disabled>
                  Choose a person
                </option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fullName(p)} · {p.email}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field name="positionTitle" label="Position">
            <Select defaultValue={positions[0]}>
              {positions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Field>
          {mode === "branch" ? (
            <div className="grid grid-cols-2 gap-4">
              <Field name="termStart" label="Term start" optional>
                <Input type="date" />
              </Field>
              <Field name="termEnd" label="Term end" optional>
                <Input type="date" />
              </Field>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingText="Saving…">
              <UserPlus /> Appoint
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

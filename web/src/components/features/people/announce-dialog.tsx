"use client";

import * as React from "react";
import { Send } from "lucide-react";
import { sendAnnouncement } from "@/actions/notifications";
import { ActionForm, FormError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn, pluralize } from "@/lib/utils";

/**
 * Writes to the people ticked in the list, or to the whole branch when nobody is ticked.
 * The Send button always says how many people that is.
 */
export function AnnounceDialog({
  branchId,
  selected,
  everyoneCount,
  meId,
  onClose,
  onSent,
}: {
  branchId: string;
  selected: { id: string; name: string }[];
  /** Everyone in the branch except the person writing. */
  everyoneCount: number;
  meId: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const others = selected.filter((p) => p.id !== meId);
  const [to, setTo] = React.useState<"picked" | "everyone" | null>(others.length ? "picked" : selected.length || !everyoneCount ? null : "everyone");
  const count = to === "everyone" ? everyoneCount : to === "picked" ? others.length : 0;
  const names = others.slice(0, 3).map((p) => p.name);
  const rest = others.length - names.length;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title="Send an announcement" description="It shows under the bell in Pilott. No email is sent.">
        <ActionForm
          action={sendAnnouncement}
          className="space-y-4"
          onSuccess={() => {
            onSent();
            onClose();
          }}
        >
          <input type="hidden" name="branchId" value={branchId} />
          {to === "picked" ? others.map((p) => <input key={p.id} type="hidden" name="userId" value={p.id} />) : null}
          <FormError />
          <fieldset className="space-y-1.5">
            <legend className="mb-1.5 text-[13px] font-medium text-ink-secondary">Who gets it</legend>
            {selected.length ? (
              <Choice value="picked" checked={to === "picked"} onPick={() => setTo("picked")} disabled={!others.length} title={`The people you ticked (${others.length})`}>
                {others.length ? `${names.join(", ")}${rest > 0 ? ` and ${rest} more` : ""}` : "You only ticked yourself."}
                {others.length && others.length < selected.length ? ". You do not get your own message." : ""}
              </Choice>
            ) : null}
            <Choice value="everyone" checked={to === "everyone"} onPick={() => setTo("everyone")} disabled={!everyoneCount} title={`Everyone in the branch (${everyoneCount})`}>
              {!everyoneCount ? "Nobody else has joined yet." : selected.length ? "Not only the people you ticked." : "To write to only some people, close this and tick them in the list first."}
            </Choice>
          </fieldset>
          <Field name="title" label="Title">
            <Input required minLength={3} maxLength={120} autoComplete="off" placeholder="General meeting on Friday at 4 pm" />
          </Field>
          <Field name="body" label="Message" optional>
            <Textarea rows={4} maxLength={1000} placeholder="Anything people need to know or bring." />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton pendingText="Sending…" disabled={!count}>
              <Send /> {count ? `Send to ${pluralize(count, "person", "people")}` : everyoneCount ? "Pick who gets it" : "Nobody to send to"}
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

function Choice({ value, checked, onPick, disabled, title, children }: { value: string; checked: boolean; onPick: () => void; disabled?: boolean; title: string; children: React.ReactNode }) {
  return (
    <label
      className={cn(
        "relative flex min-h-11 items-start gap-3 rounded-2xl bg-raised/60 px-4 py-3 transition-colors duration-200 has-[:checked]:bg-primary-bg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary",
        disabled ? "opacity-60" : "cursor-pointer hover:bg-raised",
      )}
    >
      <input type="radio" name="to" value={value} checked={checked} onChange={onPick} disabled={disabled} className="mt-0.5 size-4 shrink-0 accent-primary touch:size-5" />
      <span className="min-w-0">
        <span className="block text-[13.5px] font-medium">{title}</span>
        <span className="block break-words text-[12px] text-ink-muted">{children}</span>
      </span>
    </label>
  );
}

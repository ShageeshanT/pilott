/* eslint-disable @next/next/no-img-element */
"use client";

import * as React from "react";
import { ImagePlus, Loader2, Megaphone, Pencil } from "lucide-react";
import { saveBanner, takeDownBanner } from "@/actions/banners";
import type { BannerChoice, HomeBanner } from "@/data/banners";
import { ActionForm, FormError, useFieldError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { shrinkImage } from "@/lib/shrink-image";
import { dayKey } from "@/lib/time";

const inDays = (n: number) => dayKey(new Date(Date.now() + n * 86_400_000));

/** Posts a banner to everyone's Home, or changes one that is there. */
export function BannerDialog({
  branchId,
  choices,
  /** Only the SB ExCom may post something that is not about an event, and write to everyone's bell. */
  admin,
  banner,
  eventId,
  small,
}: {
  branchId: string;
  choices: BannerChoice[];
  admin: boolean;
  banner?: Pick<HomeBanner, "title" | "body" | "showUntil" | "image"> & { id: string; eventId: string | null };
  eventId?: string;
  /** Just a pencil, for the corner of the banner itself. */
  small?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {banner && small ? (
          <Button variant="outline" size="icon-sm" aria-label={`Change the banner: ${banner.title}`}>
            <Pencil />
          </Button>
        ) : (
          <Button variant="outline">
            <Megaphone /> {banner ? "Change banner" : "Post a banner"}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent title={banner ? "Change banner" : "Post a banner"} description={banner ? undefined : "It shows at the top of everyone's Home."}>
        <BannerForm key={String(open)} branchId={branchId} choices={choices} admin={admin} banner={banner} eventId={eventId} close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function BannerForm({ branchId, choices, admin, banner, eventId, close }: { close: () => void } & React.ComponentProps<typeof BannerDialog>) {
  const [about, setAbout] = React.useState(banner ? (banner.eventId ?? "") : (eventId ?? (admin ? "" : (choices[0]?.id ?? ""))));
  const event = choices.find((c) => c.id === about);
  const [until, setUntil] = React.useState(banner?.showUntil ?? event?.lastDay ?? inDays(7));
  const [busy, setBusy] = React.useState(false);
  const pictureRef = React.useRef<File | null>(null);

  const pick = (id: string) => {
    setAbout(id);
    // The call ends when joining does. Someone who already chose a day for an old banner keeps it.
    if (!banner) setUntil(choices.find((c) => c.id === id)?.lastDay ?? inDays(7));
  };
  const send: typeof saveBanner = (prev, fd) => {
    if (pictureRef.current) fd.set("picture", pictureRef.current);
    return saveBanner(prev, fd);
  };

  return (
    <ActionForm action={send} className="space-y-4" onSuccess={close}>
      <input type="hidden" name="branchId" value={branchId} />
      {banner ? <input type="hidden" name="bannerId" value={banner.id} /> : null}
      <FormError />
      <Field name="eventId" label="What is it about?" hint={event ? "Volunteers get a button to ask to join." : undefined}>
        <Select value={about} onChange={(e) => pick(e.target.value)}>
          {admin ? <option value="">A notice, no event</option> : null}
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </Select>
      </Field>
      <Field name="title" label="Title">
        <Input required minLength={3} maxLength={80} autoComplete="off" defaultValue={banner?.title} placeholder={event ? "We need ushers and photographers" : "General meeting on Friday at 4 pm"} />
      </Field>
      <Field name="body" label="Message" optional>
        <Textarea rows={2} maxLength={240} defaultValue={banner?.body ?? ""} placeholder="One or two sentences." />
      </Field>
      <PicturePicker current={banner?.image ?? null} pictureRef={pictureRef} busy={busy} setBusy={setBusy} />
      <Field name="showUntil" label="Last day to show it">
        <Input type="date" required min={dayKey()} max={inDays(119)} value={until} onChange={(e) => setUntil(e.target.value)} />
      </Field>
      {admin && !banner ? (
        <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-[13.5px] text-ink-secondary">
          <input type="checkbox" name="tell" value="yes" defaultChecked className="size-4 shrink-0 accent-primary touch:size-5" />
          Also tell everyone under the bell
        </label>
      ) : null}
      <DialogFooter>
        {banner ? (
          <ConfirmButton action={takeDownBanner} payload={{ bannerId: banner.id }} variant="danger" confirm="Take this banner down for everyone?" onDone={close} className="mr-auto">
            Take down
          </ConfirmButton>
        ) : (
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
        )}
        <SubmitButton pendingText="Saving…" disabled={busy}>
          {banner ? "Save" : "Post"}
        </SubmitButton>
      </DialogFooter>
    </ActionForm>
  );
}

function PicturePicker({ current, pictureRef, busy, setBusy }: { current: string | null; pictureRef: React.RefObject<File | null>; busy: boolean; setBusy: (b: boolean) => void }) {
  const input = React.useRef<HTMLInputElement>(null);
  const [shown, setShown] = React.useState(current);
  const [problem, setProblem] = React.useState<string | null>(null);
  const refused = useFieldError("picture");
  React.useEffect(() => () => void (shown?.startsWith("blob:") && URL.revokeObjectURL(shown)), [shown]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setProblem(null);
    setBusy(true);
    try {
      pictureRef.current = await shrinkImage(file);
      setShown(URL.createObjectURL(pictureRef.current));
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Couldn't read that picture.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium text-ink-secondary">
        Poster <span className="font-normal text-ink-muted">optional</span>
      </p>
      <div className="flex items-center gap-3">
        {shown ? <img src={shown} alt="The poster you picked" className="h-20 w-16 shrink-0 rounded-xl bg-raised object-cover" /> : null}
        <Button variant="outline" size="sm" onClick={() => input.current?.click()} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />} {shown ? "Change picture" : "Add a picture"}
        </Button>
        {shown ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              pictureRef.current = null;
              setShown(null);
            }}
          >
            Remove
          </Button>
        ) : null}
      </div>
      {current && !shown ? <input type="hidden" name="removePicture" value="yes" /> : null}
      <input ref={input} type="file" accept="image/*" hidden onChange={onPick} />
      {(problem ?? refused) ? <p className="mt-1 text-[11.5px] font-medium text-danger-dark">{problem ?? refused}</p> : null}
    </div>
  );
}

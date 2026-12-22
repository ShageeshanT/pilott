"use client";

import * as React from "react";
import Link from "next/link";
import { BadgeCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { verifySeenHours } from "@/actions/hours";
import type { HoursRow } from "@/data/hours";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Organisers } from "@/components/ui/chapter-logo";
import { Checkbox, Select } from "@/components/ui/input";
import { UNUSUAL_HOURS } from "@/lib/constants";
import { safely } from "@/lib/safely";
import { cn, formatDate, formatDateTime, formatRelative, fullName, pluralize } from "@/lib/utils";
import { ReviewDialog, SkillList } from "./review-dialog";

/** 500 typed for 5 must not slip through with a tick: these only go through Review. */
const unusual = (r: HoursRow) => r.hours > UNUSUAL_HOURS;

export function HoursQueue({ branchId, base, rows }: { branchId: string; base: string; rows: HoursRow[] }) {
  const [ticked, setTicked] = React.useState<Set<string>>(new Set());
  const [eventId, setEventId] = React.useState("");
  const [reviewing, setReviewing] = React.useState<HoursRow | null>(null);
  /** Which button is waiting: a row's id, or "picked" for the ones ticked. */
  const [busy, setBusy] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();

  const byEvent = new Map<string, { title: string; n: number }>();
  for (const r of rows) byEvent.set(r.event.id, { title: r.event.title, n: (byEvent.get(r.event.id)?.n ?? 0) + 1 });
  // The last row of the picked event may have just been verified; fall back to showing everything.
  const onlyEvent = byEvent.has(eventId) ? eventId : "";
  const shown = onlyEvent ? rows.filter((r) => r.event.id === onlyEvent) : rows;
  // Only what is on screen counts as ticked, so a filter never hides something about to be verified.
  const usual = shown.filter((r) => !unusual(r));
  const picked = usual.filter((r) => ticked.has(r.id));
  const all = usual.length > 0 && picked.length === usual.length;
  // Once verified the row is gone from the list, but the form still has to say so before it closes.
  const review = reviewing && (rows.find((r) => r.id === reviewing.id) ?? reviewing);

  const tick = (id: string, on: boolean) =>
    setTicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const verify = (list: HoursRow[], key: string) => {
    if (pending || !list.length) return;
    setBusy(key);
    start(async () => {
      const fd = new FormData();
      fd.set("branchId", branchId);
      for (const r of list) fd.append("seen", `${r.id}:${r.stamp}`);
      try {
        const res = await safely(() => verifySeenHours(fd));
        if (res?.ok) toast.success(res.message);
        else toast.error(res?.error ?? "That did not work. Try again.");
      } catch {
        toast.error("Could not reach Pilott. Check your connection and try again.");
      }
    });
  };

  return (
    <>
      {byEvent.size > 1 ? (
        <div className="mb-3 w-fit max-w-full">
          <Select aria-label="Event" value={onlyEvent} onChange={(e) => setEventId(e.target.value)} className="rounded-full bg-surface pl-4 text-[13px]">
            <option value="">All events ({rows.length})</option>
            {[...byEvent].map(([id, e]) => (
              <option key={id} value={id}>
                {e.title} ({e.n})
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      <Card>
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-t-[inherit] border-b border-line bg-surface px-3 py-2.5 sm:px-4">
          <label
            className="flex min-h-10 cursor-pointer select-none items-center gap-3 rounded-xl px-1.5 text-[13px] font-medium"
            ref={(el) => {
              // The dash for "some of them" can only be set from script.
              const box = el?.querySelector("input");
              if (box) box.indeterminate = picked.length > 0 && !all;
            }}
          >
            <Checkbox checked={all} disabled={!usual.length} onChange={(e) => setTicked(e.target.checked ? new Set(usual.map((r) => r.id)) : new Set())} />
            {picked.length ? (
              <span>
                {picked.length} selected<span className="max-sm:sr-only">, {pluralize(sum(picked), "hour")}</span>
              </span>
            ) : (
              "Select all"
            )}
          </label>
          <Button className="ml-auto" disabled={pending || !picked.length} onClick={() => verify(picked, "picked")}>
            {pending && busy === "picked" ? <Loader2 className="animate-spin" /> : <BadgeCheck />} Verify selected
          </Button>
        </div>

        <ul className="divide-y divide-line">
          {shown.map((r) => (
            <Row
              key={r.id}
              row={r}
              base={base}
              ticked={ticked.has(r.id)}
              onTick={(on) => tick(r.id, on)}
              disabled={pending}
              busy={pending && busy === r.id}
              onVerify={() => verify([r], r.id)}
              onReview={() => setReviewing(r)}
            />
          ))}
        </ul>

        {review ? <ReviewDialog key={review.id} branchId={branchId} row={review} onClose={() => setReviewing(null)} /> : null}
      </Card>
    </>
  );
}

const sum = (rows: HoursRow[]) => rows.reduce((n, r) => n + r.hours, 0);

function Row({
  row: r,
  base,
  ticked,
  onTick,
  disabled,
  busy,
  onVerify,
  onReview,
}: {
  row: HoursRow;
  base: string;
  ticked: boolean;
  onTick: (on: boolean) => void;
  disabled: boolean;
  busy: boolean;
  onVerify: () => void;
  onReview: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const textId = React.useId();
  const name = fullName(r.person);
  const large = unusual(r);
  return (
    <li className={cn("flex gap-1.5 px-3 py-3 transition-colors sm:gap-2.5 sm:px-4", ticked && "bg-primary-soft/50")}>
      {large ? (
        <span aria-hidden className="size-10 shrink-0" />
      ) : (
        <label className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:bg-raised">
          <Checkbox checked={ticked} onChange={(e) => onTick(e.target.checked)} aria-label={`Select ${name}, ${r.event.title}`} />
        </label>
      )}
      <Avatar user={r.person} size="md" className="mt-0.5 max-sm:hidden" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/u/${r.person.handle ?? r.person.id}`} className="inline-flex max-w-full min-h-7 items-center text-[14px] font-semibold hover:text-primary-text touch:min-h-10">
              <span className="truncate">{name}</span>
            </Link>
            <p className="break-words text-[12.5px] text-ink-secondary">
              {r.role ?? "No longer on this event"} ·{" "}
              <Link href={`${base}/events/${r.event.id}`} className="font-medium underline-offset-2 hover:text-primary-text hover:underline">
                {r.event.title}
              </Link>
            </p>
            <p className="mt-1 text-[12px] text-ink-muted">
              {r.event.chapterNames.length ? <Organisers chapters={r.event.chapterNames} size="xs" className="mr-2 align-middle" /> : null}
              {r.event.startsAt ? `held ${formatDate(r.event.startsAt)} · ` : ""}
              <span title={formatDateTime(r.submittedAt)} suppressHydrationWarning>
                sent {formatRelative(r.submittedAt)}
              </span>
            </p>
          </div>
          <p className="shrink-0 pt-0.5 text-right">
            <span className="text-[17px] font-semibold tabular-nums">{r.hours}</span> <span className="text-[12.5px] text-ink-muted">{r.hours === 1 ? "hour" : "hours"}</span>
          </p>
        </div>

        <div id={textId} className="mt-2 text-[13px] text-ink-secondary">
          <p className={cn("break-words", open ? "whitespace-pre-line" : "line-clamp-2")}>{r.impactStatement}</p>
          {open ? <SkillList skills={r.skills} /> : null}
        </div>

        {large ? <p className="mt-2 text-[13px] font-medium text-warning-dark">{r.hours} hours on one event is a lot. Check it with them, then correct or verify it in Review.</p> : null}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {large ? null : (
            <Button size="sm" variant="secondary" disabled={disabled} onClick={onVerify} aria-label={`Verify ${pluralize(r.hours, "hour")} for ${name}`}>
              {busy ? <Loader2 className="animate-spin" /> : <BadgeCheck />} Verify
            </Button>
          )}
          <Button size="sm" variant={large ? "secondary" : "ghost"} disabled={disabled} onClick={onReview} title="Correct the hours or add a comment">
            Review
          </Button>
          <Button size="sm" variant="ghost" aria-expanded={open} aria-controls={textId} onClick={() => setOpen((o) => !o)}>
            {open ? "Show less" : "Read all"}
          </Button>
        </div>
      </div>
    </li>
  );
}

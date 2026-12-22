"use client";

import * as React from "react";
import { toast } from "sonner";
import { toggleCloseoutItem } from "@/actions/closeout";
import { Checkbox } from "@/components/ui/input";
import { CLOSEOUT_ITEMS } from "@/lib/constants";
import { safely } from "@/lib/safely";
import { cn } from "@/lib/utils";

/** The boxes the committee ticks itself. Each one saves on its own, and shows at once. */
export function CloseoutChecks({ eventId, ticked, locked }: { eventId: string; ticked: string[]; /** Closed: shown as they were left. */ locked: boolean }) {
  const [shown, setShown] = React.useOptimistic(ticked, (now, change: { key: string; on: boolean }) => (change.on ? [...now, change.key] : now.filter((k) => k !== change.key)));
  const [, start] = React.useTransition();

  const change = (key: string, on: boolean) =>
    start(async () => {
      setShown({ key, on });
      const fd = new FormData();
      fd.set("eventId", eventId);
      fd.set("item", key);
      fd.set("done", on ? "1" : "0");
      const res = await safely(() => toggleCloseoutItem(fd));
      if (res && !res.ok) toast.error(res.error);
    });

  return (
    <ul className="grid gap-x-4 sm:grid-cols-2">
      {CLOSEOUT_ITEMS.map((item) => {
        const on = shown.includes(item.key);
        return (
          <li key={item.key}>
            <label className={cn("flex min-h-9 items-center gap-2.5 rounded-lg text-[13px] touch:min-h-11 touch:text-[14px]", locked ? "text-ink-secondary" : "cursor-pointer")}>
              <Checkbox checked={on} disabled={locked} onChange={(e) => change(item.key, e.target.checked)} />
              {item.label}
            </label>
          </li>
        );
      })}
    </ul>
  );
}

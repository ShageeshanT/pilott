import Link from "next/link";
import { Bell as BellIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** The bell with the number of notifications not opened yet. */
export function Bell({ unread, className }: { unread: number; className?: string }) {
  return (
    <Link
      href="/notifications"
      aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
      title="Notifications"
      className={cn("relative inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-raised hover:text-ink touch:size-11", className)}
    >
      <BellIcon className="size-[18px]" strokeWidth={1.75} />
      {unread ? (
        <span aria-hidden className="absolute left-[54%] top-0 grid h-4 min-w-4 place-items-center rounded-full bg-action px-1 text-[11px] font-semibold leading-none tabular-nums text-on-action ring-2 ring-shell">
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </Link>
  );
}

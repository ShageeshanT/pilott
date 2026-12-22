import type { Metadata } from "next";
import { Award, CalendarDays, CheckCheck, ClipboardList, FileText, HeartHandshake, KanbanSquare, Megaphone, ShieldCheck, type LucideIcon } from "lucide-react";
import { markRead, openNotification } from "@/actions/notifications";
import { listNotifications, type NotificationRow } from "@/data/notifications";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { cn, formatDateTime, formatRelative, pluralize } from "@/lib/utils";

export const metadata: Metadata = { title: "Notifications" };

const ICONS: Record<string, LucideIcon> = {
  event: CalendarDays,
  volunteer: HeartHandshake,
  feedback: ClipboardList,
  letter: FileText,
  award: Award,
  task: KanbanSquare,
  role: ShieldCheck,
  announcement: Megaphone,
};

function Line({ note }: { note: NotificationRow }) {
  const Icon = ICONS[note.kind] ?? CalendarDays;
  return (
    <li>
      {/* A form, not a link: opening it also marks it as read, in one step. */}
      <form action={openNotification}>
        <input type="hidden" name="id" value={note.id} />
        <button type="submit" className="flex w-full items-start gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-hover sm:px-5">
          <span className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-full", note.unread ? "bg-primary-bg text-primary-text" : "bg-raised text-ink-muted")}>
            <Icon className="size-[18px]" strokeWidth={1.75} />
          </span>
          <span className="min-w-0 flex-1">
            <span className={cn("block break-words text-[14px] leading-snug", note.unread ? "font-semibold" : "text-ink-secondary")}>{note.title}</span>
            {note.body ? <span className="mt-0.5 block whitespace-pre-line break-words text-[13px] text-ink-secondary">{note.body}</span> : null}
            <time dateTime={note.createdAt.toISOString()} title={formatDateTime(note.createdAt)} className="mt-1 block text-[12px] text-ink-muted">
              {formatRelative(note.createdAt)}
            </time>
          </span>
          {note.unread ? <span role="img" aria-label="New" className="mt-2 size-2.5 shrink-0 rounded-full bg-primary" /> : null}
        </button>
      </form>
    </li>
  );
}

/** Everything that happened and concerns this person, newest first. */
export default async function NotificationsPage() {
  const user = await requireUser();
  const notes = await listNotifications(user.id);
  const unread = notes.filter((n) => n.unread).length;
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Notifications"
        description={unread ? `${pluralize(unread, "new one", "new ones")}` : notes.length ? "You're up to date." : undefined}
        actions={
          unread ? (
            <ConfirmButton action={markRead} payload={{}} variant="outline" size="sm">
              <CheckCheck /> Mark all as read
            </ConfirmButton>
          ) : null
        }
      />
      <Card className="overflow-hidden">
        {notes.length ? (
          <ul className="divide-y divide-line">
            {notes.map((n) => (
              <Line key={n.id} note={n} />
            ))}
          </ul>
        ) : (
          <EmptyState art="empty" title="Nothing yet" description="Invitations, approvals, tasks and letters show up here." />
        )}
      </Card>
    </div>
  );
}

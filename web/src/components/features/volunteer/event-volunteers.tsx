import Link from "next/link";
import { BadgeCheck, CalendarX2, Check, ClipboardList, HandHeart, Hourglass, Lock, Mail, Star, UserMinus, Users, X } from "lucide-react";
import { removeVolunteer, respondToInvite, reviewJoinRequest, withdrawFromEvent } from "@/actions/volunteering";
import { feedbackStamp } from "@/data/hours";
import type { PublicUser } from "@/data/people";
import type { PublicFeedback } from "@/data/volunteering";
import type { EventVolunteer, VolunteerFeedback } from "@/db/schema";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Notice } from "@/components/ui/notice";
import { LEADERSHIP_POLL_LABELS, OC_STATUS_COLORS, OC_STATUS_LABELS } from "@/lib/constants";
import { joinDeadline, placeTotals, type Place } from "@/lib/event-places";
import { fullName, pluralize } from "@/lib/utils";
import { AcceptRequestButton, AskToVolunteerDialog, InviteVolunteerDialog, VerifyFeedbackDialog, type InvitePerson } from "./event-dialogs";

export type SeatRow = { seat: EventVolunteer; user: PublicUser };
export type Participant = { user: PublicUser; role: string };

/**
 * Where the viewer stands with this event, in one banner under the status bar: invited, asked,
 * on the OC, free to ask, or (once it is over) asked for their feedback.
 */
export function SeatNotice({
  event,
  base,
  open,
  done,
  mySeat,
  onEvent,
  myFeedback,
  places,
  blocked,
}: {
  event: { id: string; title: string; joinBy: string | null; estimatedHours: number | null; closedAt: Date | null };
  base: string;
  /** Approved and not over: people can still join. */
  open: boolean;
  /** Completed or reported. */
  done: boolean;
  /** The viewer's registry seat, if any. */
  mySeat: EventVolunteer | null;
  /** On the committee, a team, or registered through the registry. */
  onEvent: boolean;
  myFeedback: PublicFeedback | null;
  places: Place[];
  /** Why the viewer can't ask to join, when they can't. */
  blocked: { title: string; text: string } | null;
}) {
  if (done) {
    if (!onEvent) return null;
    if (!myFeedback && event.closedAt) {
      return (
        <Notice className="mt-4" icon={<Lock />} title="This event is closed">
          You did not add your hours before it was closed. If they are missing, ask the SB ExCom to reopen it.
        </Notice>
      );
    }
    if (!myFeedback) {
      return (
        <Notice
          className="mt-4"
          tone="warning"
          icon={<ClipboardList />}
          title="How did it go?"
          action={
            <ButtonLink href={`${base}/volunteer/feedback/${event.id}`} size="sm">
              Add my hours
            </ButtonLink>
          }
        >
          Add your hours and what you did. It goes on your volunteering record once the ExCom verifies it.
        </Notice>
      );
    }
    return myFeedback.status === "verified" ? (
      <Notice className="mt-4" tone="success" icon={<BadgeCheck />} title={`Your work here is verified: ${pluralize(myFeedback.hours, "hour")}`}>
        {myFeedback.excomComment ? `“${myFeedback.excomComment}”` : "It is on your volunteering record."}
      </Notice>
    ) : (
      <Notice
        className="mt-4"
        icon={<Hourglass />}
        title={`You added ${pluralize(myFeedback.hours, "hour")}`}
        action={
          <ButtonLink href={`${base}/volunteer/feedback/${event.id}`} size="sm" variant="ghost">
            Edit
          </ButtonLink>
        }
      >
        Waiting for someone else on the committee or the ExCom to verify it.
      </Notice>
    );
  }
  if (!open) return null;

  if (mySeat?.status === "invited") {
    return (
      <Notice
        className="mt-4"
        tone="warning"
        icon={<Mail />}
        title={`You are invited to help as ${mySeat.role}`}
        action={
          <span className="flex items-center gap-1.5">
            <ConfirmButton action={respondToInvite} payload={{ eventId: event.id, answer: "accept" }} size="sm">
              <Check /> Accept
            </ConfirmButton>
            <ConfirmButton action={respondToInvite} payload={{ eventId: event.id, answer: "decline" }} size="sm" variant="ghost" confirm="Decline this invitation?">
              <X /> Decline
            </ConfirmButton>
          </span>
        }
      >
        Accept to join. It goes on your volunteering history.
      </Notice>
    );
  }
  if (mySeat?.status === "requested") {
    return (
      <Notice
        className="mt-4"
        icon={<Hourglass />}
        title={`You asked to join as ${mySeat.role}`}
        action={
          <ConfirmButton action={withdrawFromEvent} payload={{ eventId: event.id }} size="sm" variant="ghost" confirm="Take back your request?">
            Withdraw request
          </ConfirmButton>
        }
      >
        Waiting for the organisers to answer.
      </Notice>
    );
  }
  if (mySeat?.status === "registered") {
    return (
      <Notice
        className="mt-4"
        tone="success"
        icon={<BadgeCheck />}
        title={`You are on this event as ${mySeat.role}`}
        action={
          <ConfirmButton action={withdrawFromEvent} payload={{ eventId: event.id }} size="sm" variant="ghost" confirm="Leave this event?">
            Leave
          </ConfirmButton>
        }
      >
        You can add your hours here once the event is over.
      </Notice>
    );
  }
  if (onEvent) return null;
  if (blocked) {
    return (
      <Notice className="mt-4" icon={<CalendarX2 />} title={blocked.title}>
        {blocked.text}
      </Notice>
    );
  }
  const facts = [
    places.length ? `${pluralize(placeTotals(places).left, "place")} left` : null,
    event.estimatedHours ? `About ${pluralize(event.estimatedHours, "hour")} of your time` : null,
    joinDeadline(event.joinBy)?.text,
  ].filter(Boolean);
  return (
    <Notice className="mt-4" icon={<HandHeart />} title="Want to help with this?" action={<AskToVolunteerDialog eventId={event.id} eventTitle={event.title} places={places} />}>
      {facts.map((f) => `${f}. `).join("")}The people running the event answer your request.
    </Notice>
  );
}

const SEAT_ORDER = { requested: 0, invited: 1, registered: 2 };

/** Volunteers who are not on the committee or a team: asked, invited, and in. People running the event manage them here. */
export function VolunteersCard({
  eventId,
  rows,
  canManage,
  canInvite,
  people,
  places,
  over,
}: {
  eventId: string;
  rows: SeatRow[];
  /** Runs the event, and the event is not closed. */
  canManage: boolean;
  canInvite: boolean;
  people: InvitePerson[];
  places: Place[];
  over: boolean;
}) {
  const shown = rows.filter((r) => canManage || r.seat.status === "registered").sort((a, b) => SEAT_ORDER[a.seat.status] - SEAT_ORDER[b.seat.status]);
  if (!shown.length && !canInvite) return null;
  const registered = rows.filter((r) => r.seat.status === "registered").length;
  const waiting = rows.filter((r) => r.seat.status === "requested").length;
  return (
    <Card id="volunteers" className="scroll-mt-6">
      <CardHeader
        title="Volunteers"
        icon={<Users />}
        description={
          shown.length
            ? [registered ? `${registered} volunteering` : null, canManage && waiting ? `${waiting} asked to join` : null].filter(Boolean).join(" · ") || "Invitations sent, nobody confirmed yet."
            : "People helping who are not on the committee or a team. Add them here, or they can ask from Join an event."
        }
        actions={canInvite ? <InviteVolunteerDialog eventId={eventId} people={people} places={places} over={over} /> : null}
      />
      {shown.length ? (
        <CardContent className="space-y-1 pb-4 pt-0">
          {shown.map(({ seat, user }) => (
            <div key={seat.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-2 py-2 hover:bg-hover">
              <Avatar user={user} size="sm" />
              <div className="min-w-0 flex-1 basis-40">
                <PersonLink user={user} />
                <div className="break-words text-xs text-ink-muted">{seat.status === "requested" && seat.note ? `${seat.role} · “${seat.note}”` : seat.role}</div>
              </div>
              {seat.status !== "registered" || canManage ? (
                <Badge color={OC_STATUS_COLORS[seat.status]} size="xs">
                  {OC_STATUS_LABELS[seat.status]}
                </Badge>
              ) : null}
              {canManage ? (
                seat.status === "requested" ? (
                  <span className="flex items-center gap-1.5">
                    <AcceptRequestButton seatId={seat.id} name={user.firstName} askedFor={seat.role} places={places} size="xs" />
                    <ConfirmButton action={reviewJoinRequest} payload={{ seatId: seat.id, answer: "decline" }} size="xs" variant="ghost" confirm={`Decline ${user.firstName}'s request?`}>
                      Decline
                    </ConfirmButton>
                  </span>
                ) : (
                  <ConfirmButton
                    action={removeVolunteer}
                    payload={{ seatId: seat.id }}
                    variant="ghost"
                    size="icon-sm"
                    confirm={seat.status === "invited" ? `Cancel ${user.firstName}'s invitation?` : `Remove ${fullName(user)} from this event?`}
                    aria-label={seat.status === "invited" ? "Cancel invitation" : "Remove from this event"}
                    title={seat.status === "invited" ? "Cancel invitation" : "Remove from this event"}
                  >
                    <UserMinus />
                  </ConfirmButton>
                )
              ) : null}
            </div>
          ))}
        </CardContent>
      ) : null}
    </Card>
  );
}

function PersonLink({ user }: { user: PublicUser }) {
  return (
    <Link href={`/u/${user.handle ?? user.id}`} className="flex min-h-7 w-fit max-w-full items-center text-sm font-semibold hover:text-primary-text touch:min-h-10">
      <span className="truncate">{fullName(user)}</span>
    </Link>
  );
}

export type FeedbackRow = { feedback: VolunteerFeedback; user: PublicUser };

/** After the event: who has written their feedback, and the button to verify it. Only for people running the event. */
export function FeedbackCard({ participants, rows, viewerId }: { participants: Participant[]; rows: FeedbackRow[]; viewerId: string }) {
  // Someone may have written down their hours and been taken off the event since. Those hours still
  // have to be verified before the event can close, so they stay on the list.
  const listed = new Set(participants.map((p) => p.user.id));
  const everyone = [...participants, ...rows.filter((r) => !listed.has(r.user.id)).map((r) => ({ user: r.user, role: "No longer on this event" }))];
  if (!everyone.length) return null;
  const byUser = new Map(rows.map((r) => [r.user.id, r.feedback]));
  const verified = rows.filter((r) => r.feedback.status === "verified").length;
  const toVerify = rows.length - verified;
  return (
    <Card id="feedback" className="scroll-mt-6">
      <CardHeader
        title="Hours and feedback"
        icon={<ClipboardList />}
        description={`${verified} of ${everyone.length} verified${toVerify ? ` · ${toVerify} to verify` : ""}. Verified hours and skills go on each person's record.`}
      />
      <CardContent className="space-y-1 pb-4 pt-0">
        {everyone.map(({ user, role }) => {
          const f = byUser.get(user.id);
          return (
            <div key={user.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-2 py-2 hover:bg-hover">
              <Avatar user={user} size="sm" />
              <div className="min-w-0 flex-1 basis-40">
                <PersonLink user={user} />
                <div className="truncate text-xs text-ink-muted">{role}</div>
              </div>
              {!f ? (
                <Badge color="zinc" size="xs">
                  Not sent yet
                </Badge>
              ) : f.status === "verified" ? (
                <>
                  {f.performanceRating ? (
                    <span className="inline-flex items-center gap-1 text-[12px] tabular-nums text-ink-muted" title={f.leadershipPoll ? `Private: ${LEADERSHIP_POLL_LABELS[f.leadershipPoll]}` : "Private rating"}>
                      <Star className="size-3.5 fill-warning text-warning" /> {f.performanceRating}/5
                    </span>
                  ) : null}
                  <Badge color="mint" size="xs">
                    Verified · {f.hours} h
                  </Badge>
                </>
              ) : user.id === viewerId ? (
                <Badge color="amber" size="xs" title="Someone else on the committee verifies your own feedback">
                  Yours, to be verified
                </Badge>
              ) : (
                <>
                  <Badge color="amber" size="xs">
                    To verify · {f.hours} h
                  </Badge>
                  <VerifyFeedbackDialog feedback={{ id: f.id, stamp: feedbackStamp(f), name: fullName(user), role, impactStatement: f.impactStatement, skills: f.skills, hours: f.hours }} />
                </>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

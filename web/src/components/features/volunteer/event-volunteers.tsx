import Link from "next/link";
import { BadgeCheck, Check, ClipboardList, HandHeart, Hourglass, Mail, Star, UserMinus, Users, X } from "lucide-react";
import { removeVolunteer, respondToInvite, reviewJoinRequest, reviewLeaveRequest, withdrawFromEvent } from "@/actions/volunteering";
import type { PublicUser } from "@/data/people";
import type { PublicFeedback, VolunteerRecord } from "@/data/volunteering";
import type { EventVolunteer, VolunteerFeedback } from "@/db/schema";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Notice } from "@/components/ui/notice";
import { LEADERSHIP_POLL_LABELS, MAX_ACTIVE_OCS, OC_STATUS_COLORS, OC_STATUS_LABELS } from "@/lib/constants";
import { fullName, pluralize } from "@/lib/utils";
import { AskToVolunteerDialog, InviteVolunteerDialog, LeaveOcDialog, VerifyFeedbackDialog, type InvitePerson } from "./event-dialogs";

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
  slots,
}: {
  event: { id: string; title: string };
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
  slots: VolunteerRecord["slots"];
}) {
  const full = `All ${MAX_ACTIVE_OCS} of your OC slots are in use`;
  if (done) {
    if (!onEvent) return null;
    if (!myFeedback) {
      return (
        <Notice
          className="mt-4"
          tone="warning"
          icon={<ClipboardList />}
          title="This event is complete"
          action={
            <ButtonLink href={`${base}/volunteer/feedback/${event.id}`} size="sm">
              Share feedback
            </ButtonLink>
          }
        >
          Tell the ExCom what you did. It goes on your volunteering record once they verify it.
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
        title="Feedback sent"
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
        title={`You are invited to this OC as ${mySeat.role}`}
        action={
          <span className="flex items-center gap-1.5">
            <ConfirmButton action={respondToInvite} payload={{ eventId: event.id, answer: "accept" }} size="sm" disabled={slots.full} title={slots.full ? full : undefined}>
              <Check /> Accept
            </ConfirmButton>
            <ConfirmButton action={respondToInvite} payload={{ eventId: event.id, answer: "decline" }} size="sm" variant="ghost" confirm="Decline this invitation?">
              <X /> Decline
            </ConfirmButton>
          </span>
        }
      >
        {slots.full ? `${full}. Finish or leave one before you accept.` : "Accept to take the seat. It uses one of your OC slots."}
      </Notice>
    );
  }
  if (mySeat?.status === "requested") {
    return (
      <Notice
        className="mt-4"
        icon={<Hourglass />}
        title="You asked to join this OC"
        action={
          <ConfirmButton action={withdrawFromEvent} payload={{ eventId: event.id }} size="sm" variant="ghost" confirm="Take back your request?">
            Withdraw request
          </ConfirmButton>
        }
      >
        The organisers will confirm your seat.
      </Notice>
    );
  }
  if (mySeat?.status === "registered") {
    if (mySeat.leaveReason) {
      return (
        <Notice className="mt-4" icon={<Hourglass />} title="Leave request sent">
          You stay on this OC until an officer approves it. Reason: “{mySeat.leaveReason}”
        </Notice>
      );
    }
    return (
      <Notice
        className="mt-4"
        tone="success"
        icon={<BadgeCheck />}
        title={`You are on this OC as ${mySeat.role}`}
        action={<LeaveOcDialog eventId={event.id} eventTitle={event.title} />}
      >
        It shows on your volunteering record. To leave, send a reason; an officer has to approve it.
      </Notice>
    );
  }
  if (onEvent) return null;
  return (
    <Notice className="mt-4" icon={<HandHeart />} title="Want to help run this?" action={<AskToVolunteerDialog eventId={event.id} eventTitle={event.title} disabled={slots.full} disabledReason={full} />}>
      {slots.full ? `${full}. Joining opens again when one of your events is completed or you leave it.` : "Ask to join the organizing committee. The organisers confirm your seat."}
    </Notice>
  );
}

const SEAT_ORDER = { requested: 0, invited: 1, registered: 2 };

/** Volunteers who came through the registry: asked, invited, and on the OC. People running the event manage them here. */
export function VolunteersCard({ eventId, rows, canManage, canInvite, people }: { eventId: string; rows: SeatRow[]; canManage: boolean; canInvite: boolean; people: InvitePerson[] }) {
  const shown = rows.filter((r) => canManage || r.seat.status === "registered").sort((a, b) => SEAT_ORDER[a.seat.status] - SEAT_ORDER[b.seat.status]);
  if (!shown.length && !canInvite) return null;
  const registered = rows.filter((r) => r.seat.status === "registered").length;
  const waiting = rows.filter((r) => r.seat.status === "requested").length;
  const leaving = rows.filter((r) => r.seat.status === "registered" && r.seat.leaveReason).length;
  return (
    <Card id="volunteers" className="scroll-mt-6">
      <CardHeader
        title="Volunteers"
        icon={<Users />}
        description={
          shown.length
            ? [registered ? `${registered} on the OC` : null, canManage && waiting ? `${waiting} asked to join` : null, canManage && leaving ? `${leaving} asked to leave` : null].filter(Boolean).join(" · ") || "Invitations sent, nobody confirmed yet."
            : "People who help on the day without a committee seat or a team. Members can also ask to join from the project registry."
        }
        actions={canInvite ? <InviteVolunteerDialog eventId={eventId} people={people} /> : null}
      />
      {shown.length ? (
        <CardContent className="space-y-1 pb-4 pt-0">
          {shown.map(({ seat, user }) => (
            <div key={seat.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-2 py-2 hover:bg-hover">
              <Avatar user={user} size="sm" />
              <div className="min-w-0 flex-1 basis-40">
                <Link href={`/u/${user.handle ?? user.id}`} className="block truncate text-sm font-semibold hover:text-primary-text">
                  {fullName(user)}
                </Link>
                <div className="truncate text-xs text-ink-muted">
                  {seat.status === "registered" && seat.leaveReason
                    ? `Wants to leave: “${seat.leaveReason}”`
                    : seat.status === "requested" && seat.note
                      ? `“${seat.note}”`
                      : seat.role}
                </div>
              </div>
              {seat.status !== "registered" || canManage ? (
                <Badge color={OC_STATUS_COLORS[seat.status]} size="xs">
                  {OC_STATUS_LABELS[seat.status]}
                </Badge>
              ) : null}
              {canManage ? (
                seat.status === "requested" ? (
                  <span className="flex items-center gap-1.5">
                    <ConfirmButton action={reviewJoinRequest} payload={{ seatId: seat.id, answer: "accept" }} size="xs">
                      <Check /> Accept
                    </ConfirmButton>
                    <ConfirmButton action={reviewJoinRequest} payload={{ seatId: seat.id, answer: "decline" }} size="xs" variant="ghost" confirm={`Decline ${user.firstName}'s request?`}>
                      Decline
                    </ConfirmButton>
                  </span>
                ) : seat.status === "registered" && seat.leaveReason ? (
                  <span className="flex items-center gap-1.5">
                    <ConfirmButton action={reviewLeaveRequest} payload={{ seatId: seat.id, answer: "accept" }} size="xs" confirm={`Remove ${fullName(user)} from the OC?`}>
                      <Check /> Approve leave
                    </ConfirmButton>
                    <ConfirmButton action={reviewLeaveRequest} payload={{ seatId: seat.id, answer: "decline" }} size="xs" variant="ghost">
                      Keep on OC
                    </ConfirmButton>
                  </span>
                ) : (
                  <ConfirmButton
                    action={removeVolunteer}
                    payload={{ seatId: seat.id }}
                    variant="ghost"
                    size="icon-sm"
                    confirm={seat.status === "invited" ? `Cancel ${user.firstName}'s invitation?` : `Remove ${fullName(user)} from the OC?`}
                    aria-label={seat.status === "invited" ? "Cancel invitation" : "Remove from the OC"}
                    title={seat.status === "invited" ? "Cancel invitation" : "Remove from the OC"}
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

export type FeedbackRow = { feedback: VolunteerFeedback; user: PublicUser };

/** After the event: who has written their feedback, and the button to verify it. Only for people running the event. */
export function FeedbackCard({ participants, rows, viewerId }: { participants: Participant[]; rows: FeedbackRow[]; viewerId: string }) {
  if (!participants.length) return null;
  const byUser = new Map(rows.map((r) => [r.user.id, r.feedback]));
  const verified = rows.filter((r) => r.feedback.status === "verified").length;
  const toVerify = rows.length - verified;
  return (
    <Card id="feedback" className="scroll-mt-6">
      <CardHeader
        title="Volunteer feedback"
        icon={<ClipboardList />}
        description={`${verified} of ${participants.length} verified${toVerify ? ` · ${toVerify} to verify` : ""}. Verified hours and skills go on each person's record.`}
      />
      <CardContent className="space-y-1 pb-4 pt-0">
        {participants.map(({ user, role }) => {
          const f = byUser.get(user.id);
          return (
            <div key={user.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-2 py-2 hover:bg-hover">
              <Avatar user={user} size="sm" />
              <div className="min-w-0 flex-1 basis-40">
                <Link href={`/u/${user.handle ?? user.id}`} className="block truncate text-sm font-semibold hover:text-primary-text">
                  {fullName(user)}
                </Link>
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
                  <VerifyFeedbackDialog feedback={{ id: f.id, name: fullName(user), role, impactStatement: f.impactStatement, skills: f.skills, hours: f.hours }} />
                </>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

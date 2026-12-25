# Person 2 — Events

**You own:** proposing, approving, staffing, the board, the organizing committee, and the Section report.

Read [use-cases.md](use-cases.md) UC-09 to UC-17, Phase 1 and Phase 2 of [rollout-plan.md](rollout-plan.md), and gates T1 + T2 of [testing-plan.md](testing-plan.md). You do not deploy. You do not import the roster.

## Your use cases

| ID | Name | You are done when |
|---|---|---|
| UC-09 | Propose an event | Anyone in the branch can. End-before-start refused. Billing is off, so this is never blocked |
| UC-10 | Approve / move / cancel | Only SB ExCom or the chapter’s ExCom. The event committee cannot approve, cancel, or delete. Already matches the server — re-test, do not “fix” it |
| UC-11 | Plan an event | Committee seats, event teams, details |
| UC-12 | Tasks | Team member or above can add. A bare volunteer cannot. Drag To do → Doing → Done survives refresh |
| UC-13 | Join an OC | Open events only (Approved / Planning / Scheduled). Cap of two. Withdraw works |
| UC-14 | Invite / review / remove | Committee accepts, declines, removes |
| UC-15 | Feedback | Opens only when the event is Completed or Reported |
| UC-16 | Verify hours | Committee confirms hours. Not their own |
| UC-17 | Section report | Only after **Completed**. Not from Scheduled |

Approve immediately on New event: SB ExCom always; chapter ExCom only if they picked a chapter they run. Quick propose on Home is SB-only for approve-now. That is already in the app.

## Rollout you run

| When | What |
|---|---|
| 5–9 Jan 2027 | Phase 1. One **real** upcoming event. Propose → approve → Vice Chair + Secretary → Publicity and Logistics → three tasks across the board |
| Same week | Person 1 turns chapters on. You appoint each Chapter Chair |
| 12–23 Jan | Phase 2. Each chapter chair proposes one event. You (or SB ExCom) approve or send back **within two working days** |
| 26 Jan–6 Feb | One live event on the board that members can join. You run that committee |
| After an event is actually held | Mark completed, then the Section report. Never complete a future event to make a test pass |

If nothing has been held by 9 Jan, leave the rehearsal event **Scheduled** and delete it before members arrive. Feedback, verify, and report wait for a real finish (T1-11 to T1-14 then move to Person 3’s T3).

## Tests you own

T1-1 propose · T1-2 end before start · T1-3 committee cannot cancel · T1-4 committee and teams · T1-5 volunteer cannot add tasks · T1-6 chapters (with Person 1) · T1-7 two-OC cap · T1-8 decline / remove · T1-10 Polar off still allows propose.

T2-1 chapter ExCom and one team · T2-2 two-day approval; cannot approve another chapter · T2-3 collab event (either chapter’s ExCom can approve) · T2-5 phones.

Do not mark T1-9 (awards) or T1-14 (letters). Those are Person 3.

## Code still on you

1. Asking to join should name a role (Designer, Usher, …). Accepting a request should set that role in the UI (the server already accepts `role`).
2. Task create / move / edit / delete should write to the activity log (`logActivity` is missing in `web/src/actions/tasks.ts`).
3. With Person 3: volunteer feedback should ask “ready to lead” if you want the use case as written. Today only ExCom sets `leadershipPoll` on verify.

## You do not

Hold the Student Branch password. Import SAMIEEE. Deploy. Write the 26 January announcement. Run the letter queue.

## Handoff

When T1 is green, Person 3 may start letter/award tests on **finished** events only. When T2 is green, Person 3 sends the member announcement.

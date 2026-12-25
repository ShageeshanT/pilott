# Pilott rollout plan

## IEEE Student Branch of SLIIT

Pilott replaces the spreadsheet trail for membership, events, tasks, and volunteer records. This plan takes the branch from an empty production database to every member using it, without asking the whole membership to be the test group.

**Window:** 16 December 2026 → 6 February 2027  
**First members outside the ExCom:** 26 January 2027  
**Steady use:** 9 February 2027

The holiday week of 22–26 December is buffer, not a deadline week. Real working days are called out in each phase.

## What “live” means

A member can sign up with their IEEE email, land in the SLIIT workspace, and see a roster that matches the latest SAMIEEE export. The ExCom can appoint officers, approve an event, and verify hours. A volunteer can join at most two open organizing committees and request one service letter a year, at least 30 days ahead.

Demo data stays off. `SEED_DEMO` is `false` in production. The sample accounts share a published password and must not exist on the live branch.

## Who does what

| Seat | Rollout job |
|---|---|
| Student Branch account (`sliit.ieee@gmail.com`) | Owns production, imports the roster, and is the only account that can delete users. |
| Chair | Go / no-go at the end of each phase. |
| Secretary | Appoints the ExCom in the app and keeps the decision log. |
| Membership Development Officer | Owns the weekly SAMIEEE import after go-live. |
| Webmaster | Deploys, env vars, domain, mail, and the defect list. |
| Chapter Chairs | Phase 2. Each chair runs one event inside their chapter before members are invited. |
| Counselor | Informed at each go / no-go. Does not operate the app day to day. |

## Decisions to lock before Phase 1

Make these on 16–17 December. Changing them after members arrive means a second announcement.

| Decision | Recommendation for SLIIT | Why |
|---|---|---|
| Host | Vercel Hobby + Neon in Singapore, or Railway + Railway Postgres | The container disk is wiped on every Railway deploy, and Vercel has no disk. Embedded PGlite is for laptops only. |
| Email confirmation | On, with Resend and a verified `MAIL_FROM` | Membership is matched on email. An unconfirmed address should not open the branch. Railway Free, Trial, and Hobby block outbound SMTP, so Resend is the mail path that works on either host. |
| Google sign-in | Off for the first member wave | Email and password is enough. Add Google in March once the roster match is trusted. |
| Billing (Polar) | Off | The branch is not charging itself to propose events. Leave the three Polar variables empty. |
| Roster file | This week’s SAMIEEE Detailed View, imported by the Student Branch account | The file is not in git. On Vercel, split it if it is over 4.5 MB. |
| Who is told | ExCom first, then chapter chairs and team leads, then members | Each group only arrives after the previous group has finished one real event. |

## Phases

### Phase 0 — Production exists

**16–19 December 2026** (three working days)

The app is deployed. Nobody except the Webmaster and the Chair signs in.

1. Create the host project with root directory `web`.
2. Attach Postgres in the same region as the app (Singapore on Vercel).
3. Set `OWNER_EMAIL` to `sliit.ieee@gmail.com`, a real `OWNER_PASSWORD` of 8 or more characters, `OWNER_FIRST_NAME` / `OWNER_LAST_NAME` / `OWNER_HANDLE`, and `SEED_DEMO=false`.
4. Set `EMAIL_CODES=on`, `RESEND_API_KEY`, and `MAIL_FROM`.
5. Deploy. First boot creates the Student Branch account, the SLIIT workspace at `/b/sliit`, and the society catalog.
6. Sign in as the Student Branch account and import the current SAMIEEE export (UC-05).
7. Appoint the sitting ExCom (UC-06). They sign up themselves with their IEEE emails, then the Chair or Secretary assigns seats. Do not share the Student Branch password.

**Exit.** Chair can sign in, see the SLIIT workspace, and find their own name on the imported roster with the correct paid or unpaid mark. A throwaway sign-up receives a real 6-digit code. Health check `/api/health` returns success.

**Stop the rollout if** the roster import mis-maps columns, or mail does not arrive. Fix that before any officer depends on it.

### Phase 1 — ExCom only

**5–9 January 2027**, after the holiday buffer of 22 December–4 January

About ten people: the sitting SB ExCom. They use production, not a laptop database.

They finish one closed loop on a real upcoming event, or on the next event already agreed in the semester plan:

1. A volunteer-level officer proposes it (UC-09).
2. Chair or Secretary approves it (UC-10).
3. The committee appoints Vice Chair, Secretary, and two event teams (UC-11, UC-08).
4. Those teams move three tasks across To do → Doing → Done (UC-12).
5. Mark the event completed only if it has actually happened. Do not fake a Section report (UC-17) for an event that has not been held. If nothing has been held yet, leave the rehearsal event in **Scheduled** and delete it before members arrive.

In parallel, turn on the chapters the branch actually runs (UC-07) and appoint each Chapter Chair.

**Exit, Friday 9 January, Chair’s go / no-go.**

- Every ExCom seat can do what [use cases](use-cases.md) allow that seat, and cannot open the admin console.
- The roster check matches a paid member and an unpaid member the Membership Development Officer picks by hand.
- The defect list has no open blocker (see the testing plan).

**No-go.** Stay on Phase 1 for another week. Members are not invited to a branch that cannot approve an event.

### Phase 2 — Chapter chairs and team leads

**12–23 January 2027**

Audience: Chapter ExCom and standing-team leads. Still not the full membership.

Each chapter chair, in their own chapter:

1. Appoints the rest of that chapter’s ExCom.
2. Proposes one chapter event and takes it to **Approved** or **Planning**.
3. Creates one team and adds its lead.

SB ExCom watches **Events** for the proposed-count badge and approves or sends back within two working days. That is the service level members will be promised later.

**Exit, Friday 23 January.**

- Every active chapter has a Chair in the app and one event that is not stuck on Proposed.
- A chapter officer cannot approve another chapter’s event, and cannot open letter requests, awards, or settings.
- The Student Branch account has imported a fresh SAMIEEE file dated this week.

### Phase 3 — Members

**26 January – 6 February 2027**

Announce once, in the channels the branch already uses (general meeting, WhatsApp, email from `sliit.ieee@gmail.com`). One page, not a manual:

- Sign up with the email on your IEEE account.
- Username is public. Password is yours.
- If your email is on this week’s roster, you are verified on the welcome step. If not, enter your member number. It links only when the roster has that number under the same email.
- You can propose an event. It waits for the ExCom.
- You can join two organizing committees at a time.
- Service letters: one a year, ask at least 30 days before you need it. The branch aims to have it ready in about two weeks.

Run one live event on the board during these two weeks. That event’s committee invites volunteers, and anyone who already finished an earlier event writes feedback so verification (UC-16) is exercised on real hours.

Office hours: Webmaster plus one ExCom member, 30 minutes, twice in the first week (27 January and 29 January), for people whose email does not match the roster.

**Exit, Friday 6 February.**

- New sign-ups from the announcement are verified, or are waiting on a roster mismatch that a human has looked at.
- At least one event has volunteers on it who joined through the registry, not only people the committee typed in.
- No shared passwords. The Student Branch password has not been sent to a member.

### Phase 4 — Steady running

**From Monday 9 February 2027**

| Cadence | Owner | Action |
|---|---|---|
| Weekly, the day the SAMIEEE export arrives | Membership Development Officer, signed in as themselves | Hand the file to the Student Branch account holder, who imports it. Paid / unpaid updates. Roles do not. |
| Each event | Event Chair | Committee, teams, board, then the Section report after the event. |
| Within a week of an event ending | Event committee | Verify feedback that was submitted. |
| Within 14 days of a letter request | Secretary | Move Pending → In progress → Ready → Delivered, or reject with a written reason. |
| Monthly | Chair | Volunteer of the Month (UC-20), from verified hours, not from memory. |
| Each deploy | Webmaster | `main` already typechecks, lints, and deploys. Read the Actions run before telling the branch to refresh. |

Google sign-in and Polar billing stay off until the Chair asks for them. They are configuration, not a second rollout, once mail and the roster are boring.

## How people hear

| When | Who | What they are told |
|---|---|---|
| 17 December | ExCom | Production URL, “sign up with your IEEE email”, and the date of the 5 January working session. The Student Branch password is not in this message. |
| 5 January | ExCom | Working session. One event, end to end. |
| 12 January | Chapter chairs and team leads | You are in. Propose one event this fortnight. Members are not invited yet. |
| 26 January | All members | The one-page announcement above. |
| 6 February | ExCom | What fraction of the roster has an account, which emails failed to match, and whether letter requests have started. |

## Risks

| Risk | What we do |
|---|---|
| Roster email and the email a student types differ by a dot or an old inbox | Office hours in the first member week. Do not hand-link a number to a different email. The app refuses that on purpose. |
| SAMIEEE file is wide and the column guess is wrong | Confirm the first five rows on every import. Keep last week’s file until this week’s import has been spot-checked. |
| Holiday week slips Phase 0 | Phase 1 does not start until the Phase 0 exit is true, even if that pushes 5 January. Later phases slide by the same number of days. Members do not get the lost days donated from testing. |
| Someone shares the Student Branch password | Rotate it. That account can delete users and re-import the roster. Officers use their own accounts. |
| Vercel body limit rejects the roster | Split the export. Prefer Railway if the export is routinely over 4.5 MB. |
| A deploy goes out during a general meeting | Do not push to `main` during the 26 January announcement or the two office-hour slots. |

## Rollback

The host keeps the previous deployment. If sign-in or the roster import breaks after a deploy, roll back the deployment in the host’s dashboard. Do not delete `DATABASE_URL` and do not wipe Postgres to “start clean”: that destroys appointments and events. A laptop reset is `web/.data/` only, and that directory is not production.

If the member announcement has to be pulled, say so the same day, in the same channel. Leave existing accounts in place. A silent rollback is how people decide the tool lost their work.

## Done

The rollout is finished on 6 February 2027 when the Chair can answer yes to all of these:

1. The live roster is this week’s SAMIEEE export, and two hand-picked members show the right paid or unpaid mark.
2. A member who is not on the ExCom has proposed an event, and the ExCom has approved or refused it inside two working days.
3. One event has a committee, teams, and a board that those people actually moved.
4. Verified hours exist for at least one finished event, or the branch has no finished event yet and has written that down.
5. The Student Branch password is known to one holder, and demo seed is off.

# Pilott testing plan

## IEEE Student Branch of SLIIT

Testing exists to stop a phase of the [rollout](rollout-plan.md) from opening to the next audience. Each gate below maps to use cases in [use-cases.md](use-cases.md). A failed blocker holds the next invitation. A failed annoyance does not.

**Window:** 16 December 2026 → 6 February 2027, on the same dates as the rollout.

## How we test

Three layers, in this order. Later layers do not start while the earlier layer is red.

| Layer | Where | Who | What it proves |
|---|---|---|---|
| Check | GitHub Actions on every push and pull request | Webmaster | `web` typechecks and lints. A failed check does not deploy. |
| Scripted | Production, with accounts created for the test | Webmaster, then one officer who did not set the test up | The use cases, including the refusals. |
| Rehearsal | Production, with a real event | The audience of the current phase | A person who was not in the room when the app was built can finish the job. |

Local `npm run dev` with the embedded database is for the Webmaster while fixing a defect. It is not evidence that production works. Production has its own Postgres, its own mail, and no demo seed.

## Accounts

Create these on production during 16–19 December. Use real inboxes the branch controls, or plus-addresses on those inboxes. Do not use the sample roster’s published passwords.

| Account | Seat under test | Used in |
|---|---|---|
| `sliit.ieee@gmail.com` | Student Branch account | Roster import, and to confirm this account is never blocked by billing |
| Chair’s IEEE email | SB ExCom | Approve, letters, awards, settings |
| A second ExCom email | SB ExCom | So approval is not a one-person trick |
| Chapter Chair (CS or whichever chapter is real) | Chapter ExCom | Chapter event, and the refusal to approve another chapter’s event |
| Event team lead | Team lead | Add and remove members, edit that team’s tasks |
| Two ordinary members | Volunteer | Propose, join a committee, feedback, service letter |
| One address that is **not** on the roster | Volunteer, unmatched | Member-number refusal |

After Phase 1, keep the two ordinary members. Add real chapter chairs rather than inventing more test people.

## Severity

| Level | Meaning | Gate |
|---|---|---|
| Blocker | Wrong person can do it, or the right person cannot finish the use case. Data loss, a roster linked to the wrong human, a letter for events they were not on, sign-in down. | Holds the next phase. |
| Fault | The use case finishes, but a status, badge, or paid/unpaid mark is wrong. | Fix before members (Phase 3). ExCom may continue. |
| Annoyance | Wording, spacing, a slow page. | Logged. Does not hold a phase. |

Write defects as: date, account, use case id, what you did, what you expected, what happened. The Secretary keeps the list. The Webmaster closes it.

## Schedule

```
Dec 16          Dec 19        Jan 5          Jan 9         Jan 12              Jan 23        Jan 26            Feb 6
  |—— Phase 0 ——|               |—— Phase 1 ——|             |——— Phase 2 ———|                |——— Phase 3 ———|
  |—— T0 ———————|               |—— T1 ———————|             |—— T2 —————————|                |—— T3 ————————|
                 holiday buffer
                 22 Dec–4 Jan
                 no new testing
```

| Gate | Dates | Audience that may enter if the gate passes | Must be green |
|---|---|---|---|
| T0 | 16–19 Dec 2026 | SB ExCom, on 5 Jan | Deploy, mail, roster, sign-up |
| T1 | 5–9 Jan 2027 | Chapter chairs and team leads, on 12 Jan | One event loop, permission refusals |
| T2 | 12–23 Jan 2027 | All members, on 26 Jan | Each chapter, fresh roster, two-day approval |
| T3 | 26 Jan–6 Feb 2027 | Steady use, from 9 Feb | Real volunteers, real hours, no shared password |

The week of 22 December–4 January is empty on purpose. No test that depends on an officer being online is scheduled there. If T0 slips, T1 starts the next working Monday and every later date moves by the same gap.

---

## T0 — Production is safe to hand to the ExCom

**16–19 December 2026.** Webmaster runs it. Chair repeats the three rows marked *Chair* on 19 December.

| ID | Use case | Steps | Pass |
|---|---|---|---|
| T0-1 | Deploy | Open `/api/health` on the production URL. | Success. Migrations have run. `SEED_DEMO` is false: no sample volunteers. |
| T0-2 | UC-03 | Sign in as the Student Branch account with the production password. | Lands with the admin console. A wrong password is refused. |
| T0-3 | UC-01, UC-02 | Sign up a new address with email codes on. | A real email arrives. Code works. A wrong code counts. After 15 minutes a code is dead. Resend is refused inside 45 seconds. |
| T0-4 | UC-05 | Import this week’s SAMIEEE Detailed View. Confirm the first five rows before running it. | Members upsert by member number. |
| T0-5 | UC-04 *Chair* | Sign up with an email that is on the roster. | Blue check on welcome, without typing a member number. Paid member shows the ring. Unpaid member shows unpaid, not paid. |
| T0-6 | UC-04 | On the unmatched account, enter a member number that belongs to a different email. Then enter a number that is not on the roster. | Both refused. The first must not link. |
| T0-7 | UC-06 *Chair* | Appoint the sitting ExCom to their real seats. | Each officer sees Manage. None of them sees the admin console. |
| T0-8 | UC-03 | Sign out and sign in as Chair. | Session is theirs, not the Student Branch account. |

**T0 passes when** T0-1 through T0-8 have no blocker. T0-5 and T0-6 are the ones that protect members from a bad roster match. They are not optional.

**Then stop** until 5 January.

---

## T1 — The ExCom can run one event, and cannot run the admin console

**5–9 January 2027.** The ExCom working session is the test. The Webmaster watches and writes defects. A second officer repeats the refusal rows on 8 or 9 January.

Use one real event the branch already intends to hold. If it has not happened yet, do not mark it Completed and do not file a Section report.

| ID | Use case | Steps | Pass |
|---|---|---|---|
| T1-1 | UC-09 | A volunteer-seat officer proposes the event with a title, type, and end after start. | Status is **Proposed**. Events badge counts it for ExCom. |
| T1-2 | UC-09 | Submit an event whose end is before its start. | Refused. Nothing is saved. |
| T1-3 | UC-10 | Chair approves it. The event Chair, who is not SB ExCom, tries to cancel or delete it. | Approval sticks. Cancel and delete are refused for the event committee. |
| T1-4 | UC-11, UC-08 | Appoint Vice Chair and Secretary. Create Publicity and Logistics. Set a lead on each. | Seats and teams show on the event. |
| T1-5 | UC-12 | Lead creates three tasks. A volunteer with no team seat tries to create one. Assignee moves a task To do → Doing → Done. | Lead’s tasks exist. Volunteer is refused. Drag persists after refresh. |
| T1-6 | UC-07 | Turn on only the chapters the branch runs. Appoint one Chapter Chair. | Other chapters stay off. Chapter Chair sees that chapter and not Settings, letter requests, or awards. |
| T1-7 | UC-13 | Two volunteers ask to join. A third attempt is made after both are registered, by one of them, on a second open event, then on a third. | First two register. The third open committee is refused. Cap is two. |
| T1-8 | UC-14 | Committee declines one ask and removes one registered volunteer. | Registry badges match. Removed person can ask again later. |
| T1-9 | UC-20 | Chair records a test award and then deletes it. | It appears, then it is gone. A chapter officer cannot open the form. |
| T1-10 | UC-21 | With Polar variables empty, propose another event. | Allowed. Billing must not be on for this rollout. |

Feedback, the Section report, and the service letter need a **finished** event. If the branch has none yet, mark T1-11 to T1-14 as blocked-on-reality and run them in T3 on the first event that actually ends. Do not complete a future event to make the test pass.

| ID | Use case | Steps | Pass |
|---|---|---|---|
| T1-11 | UC-15 | Volunteer on a completed event submits hours and skills. | Feedback is stored, not yet verified. |
| T1-12 | UC-16 | Committee verifies those hours with a comment. | Record shows verified hours. |
| T1-13 | UC-17 | Committee files the Section report. | Status becomes **Reported**. The event no longer accepts joins. |
| T1-14 | UC-18, UC-19 | Volunteer requests a letter for that event, needed-by at least 30 days out. Secretary moves it to Delivered and downloads the PDF. Then the same volunteer requests a second letter this year. A request needed inside 30 days. A request that includes an event they were not on. | First request queues. PDF lists verified hours only. Second request this year is refused. Early date is refused. Someone else’s event is refused. Rejecting a letter with an empty note is refused. |

**T1 passes on Friday 9 January when** T1-1 through T1-10 have no blocker, and T1-11 through T1-14 are either green or explicitly waiting on a real finished event. Chapter chairs are invited on 12 January only if that is true.

---

## T2 — Each chapter can work, and cannot see another chapter’s authority

**12–23 January 2027.** One chapter per working day is enough. Secretary checks the approval clock.

| ID | Use case | Steps | Pass |
|---|---|---|---|
| T2-1 | UC-06, UC-08 | Each Chapter Chair appoints their ExCom and one standing team with a lead. | Those people see the chapter. A team member does not see chapter approvals. |
| T2-2 | UC-09, UC-10 | Each chapter proposes one event. SB ExCom approves or sends it back within two working days. The Chapter Chair approves one of their own. | Badge clears. Chapter Chair cannot approve a different chapter’s event. |
| T2-3 | UC-09 | Propose a collab event under two chapters. | ExCom of either chapter can approve it. |
| T2-4 | UC-05 | Import a SAMIEEE file dated this week. Re-check the same paid member and unpaid member from T0-5. | Status matches the new file. Seats from T1 and T2 are still there. Import does not wipe roles. |
| T2-5 | UC-03 | Every Phase 2 person signs in on their own phone once. | They reach `/b/sliit` and see only their sidebar. |

**T2 passes on Friday 23 January when** every active chapter has a Chair and one event that is not stuck on Proposed, T2-4 did not drop roles, and no blocker is open. The member announcement on 26 January waits on this.

---

## T3 — Members, on the real announcement

**26 January – 6 February 2027.** This is not a lab. The tests are what the Secretary counts.

| ID | Use case | Steps | Pass |
|---|---|---|---|
| T3-1 | UC-01, UC-04 | After the 26 January announcement, watch the first ten sign-ups. | Roster emails verify on welcome. Mismatches are listed for office hours, not force-linked. |
| T3-2 | UC-04 | At office hours (27 and 29 January), sit with one mismatched member. | Number plus the same email links. Number plus a different email still refuses. |
| T3-3 | UC-09, UC-10 | A member who is not on the ExCom proposes an event. | ExCom acts within two working days. The member can see the new status. |
| T3-4 | UC-13 | On the live event, at least two people join through the registry, not by being typed in by the committee. | They show as Asked, then Registered, and a third open committee is still refused. |
| T3-5 | UC-15, UC-16 | When that event (or an earlier one) ends, one volunteer submits feedback and the committee verifies it. | Hours show on the record. This closes T1-11 and T1-12 if they were waiting. |
| T3-6 | UC-18 | If someone needs a letter, the needed-by date is 30 days out and the queue shows on track. | Secretary’s 14-day clock is visible. No letter is promised sooner. |
| T3-7 | Accounts | Ask the Chair, in person, who knows the Student Branch password. | One holder. It has not been pasted into the member announcement. |

**T3 passes on Friday 6 February when** T3-1 through T3-4 and T3-7 are green. T3-5 is green if any event has ended; otherwise it stays open as the first item of steady running, with a date. T3-6 runs only if a letter was actually requested.

---

## After 9 February

| When | Test | Pass |
|---|---|---|
| The day a SAMIEEE export arrives | Repeat T2-4 on that file. Spot-check one paid and one unpaid member. | Roles survive. Status matches. |
| The day after each event | UC-16 for every submitted feedback. UC-17 report filed. | Nothing sits unverified into the next month. |
| A letter’s estimated date | UC-19. Overdue is visible before the volunteer asks where it is. | Delivered with a PDF, or rejected with a note. |
| Every pull request | Actions: typecheck and lint. | Red check never deploys. |
| Before telling the branch to refresh after a deploy | Chair signs in and opens Home, Events, and one event. | Those three load. If they do not, roll the deployment back. Do not wipe the database. |

## What we are not testing in this window

- Google sign-in and Clerk webhooks. Off until March.
- Polar checkout, cancel, and revoke. Off for this rollout. When it is turned on later, the tests are: empty config still allows events, an active subscription allows events, a revoke blocks new events the same day, a cancel allows them until the period ends, and the Student Branch account can still propose.
- Load. A student branch is hundreds of people, not a traffic test. The roster import of a full Detailed View is the largest thing we throw at it, and T0-4 already does that.
- Automated browser suites. There is no test runner in the app today. The gates above are the test record. Adding a runner is a Webmaster task after 9 February, starting with T0-6 and T1-3, because those are the refusals that hurt if they regress.

## Sign-off

| Gate | Date | Chair | Result |
|---|---|---|---|
| T0 | 19 Dec 2026 | | Pass / hold |
| T1 | 9 Jan 2027 | | Pass / hold |
| T2 | 23 Jan 2027 | | Pass / hold |
| T3 | 6 Feb 2027 | | Pass / hold |

A hold names the blocker ids and the new date. It does not come with a partial invitation.

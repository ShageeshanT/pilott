# Person 3 — Members

**You own:** people’s records, service letters, awards, the defect list, and the member announcement.

Read [use-cases.md](use-cases.md) UC-04 (spot-check), UC-18 to UC-21, Phase 3 and Phase 4 of [rollout-plan.md](rollout-plan.md), and gates T3 plus T0-5 / T1-9 / T1-11–T1-14 / T2-4 of [testing-plan.md](testing-plan.md). You do not deploy. You do not run the event board.

## Your use cases

| ID | Name | You are done when |
|---|---|---|
| UC-04 | Membership match | Paid member has the ring. Unpaid is unpaid. Number + other email refused |
| UC-15 / 16 | Hours on the record | You check the volunteer’s record after Person 2 verifies. Verified hours are what letters count |
| UC-18 | Request a letter | One per calendar year. Needed-by at least 30 days out. Only finished events they were on |
| UC-19 | Issue or reject | SB ExCom queue. Reject needs a written reason. PDF when Ready or Delivered |
| UC-20 | Awards | SB ExCom only. Month+year or year. Can delete |
| UC-21 | Billing | Confirm Polar env is **empty**. Every branch can propose. Do not turn billing on |

## Rollout you run

| When | What |
|---|---|
| 19 Dec | Repeat T0-5 as Chair (or sit with Chair): roster email verifies, paid vs unpaid |
| 5–9 Jan | Keep the defect list. Chair go / no-go is recorded by you |
| 12–23 Jan | T2-4: after Person 1 imports this week’s file, you spot-check the same paid and unpaid people. Roles must still be there |
| **26 Jan** | Member announcement. One page, not a manual. Channels the branch already uses |
| 27 and 29 Jan | Office hours, 30 min, with Person 1: mismatched emails. Never hand-link a number to a different email |
| 6 Feb | Count: how many roster emails have accounts, which mismatches remain, whether any letter was requested |
| Weekly after 9 Feb | Remind Person 1 the SAMIEEE file is in. Volunteer of the Month from **verified hours**, not memory |
| Letter queue | Pending → In progress → Ready → Delivered inside about 14 days, or reject with a note |

### Announcement copy (use this)

- Sign up with the email on your IEEE account.
- Username is public. Password is yours.
- If your email is on this week’s roster, you are verified on welcome. If not, enter your member number. It links only when the roster has that number under the **same** email.
- You can propose an event. It waits for the ExCom.
- You can join two organizing committees at a time.
- Service letters: one a year, ask at least 30 days before you need it. The branch aims to have it ready in about two weeks.

Do not put the Student Branch password in this message.

## Tests you own

T0-5 Chair roster match · T1-9 award then delete · T1-11 feedback · T1-12 verify hours · T1-13 report exists (Person 2 files it; you confirm the record) · T1-14 letter: 30-day rule, one a year, wrong event refused, reject needs a note.

If no event has finished by 9 Jan, T1-11–T1-14 wait. You close them in T3 on the first real event.

T3-1 first ten sign-ups · T3-2 office hours mismatch · T3-3 a non-ExCom member proposed (Person 2 approves within two days) · T3-4 two people joined via the registry · T3-5 hours verified · T3-6 letter clock if anyone asked · T3-7 only one person knows the Student Branch password (ask in person).

## Code still on you (Person 1 may implement; you write the rule)

1. After a letter is **rejected**, the volunteer cannot request again the same year (unique year). Decide: ExCom can clear it, or that is the rule and the announcement must say so.
2. Profile stores phone and university but the form does not show them. Show them or drop them.
3. With Person 2: volunteer “ready to lead” on feedback vs ExCom-only poll.

## Defect list format

`date | who was signed in | UC-id | what they did | expected | actual | blocker / fault / annoyance`

You keep it. Person 1 closes platform bugs. Person 2 closes event bugs.

## You do not

Deploy. Import the roster (you check the result). Appoint chapter chairs. Drag tasks.

## Handoff

T3 green on 6 Feb means the Chair can answer the five “done” questions in the rollout plan. You write that yes/no list.

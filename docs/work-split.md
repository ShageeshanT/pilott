# Work split — three people

Hand these packs out as they are. Put a real name on each line and stop. Do not share the Student Branch password across the three of you.

| Seat | Pack | File |
|---|---|---|
| **Person 1 — Platform** | Deploy, sign-up, roster, mail, production | [person-1-platform.md](person-1-platform.md) |
| **Person 2 — Events** | Propose, approve, teams, board, OC, report | [person-2-events.md](person-2-events.md) |
| **Person 3 — Members** | Hours, letters, awards, member announcement | [person-3-members.md](person-3-members.md) |

**Together they own:** [use-cases.md](use-cases.md) · [rollout-plan.md](rollout-plan.md) · [testing-plan.md](testing-plan.md)

Each pack lists *their* use cases, *their* rollout dates, *their* test IDs, and the close-ups still open on their slice. If a row is not in your pack, it is not your job unless the other person is blocked.

## Names (fill in)

| Seat | Name | IEEE email |
|---|---|---|
| Person 1 — Platform | | |
| Person 2 — Events | | |
| Person 3 — Members | | |
| Student Branch account holder (one person only) | | `sliit.ieee@gmail.com` |

The Student Branch account is not a fourth pack. Person 1 holds it. Persons 2 and 3 sign up with their own IEEE emails.

## How the three stay in sync

- Shared defect list: date, account, use case id, expected, actual. Person 3 keeps it. Person 1 closes code defects.
- Go / no-go at T0 (19 Dec), T1 (9 Jan), T2 (23 Jan), T3 (6 Feb) is a **joint** yes. One no holds the next audience.
- Nobody invites the next group until their pack’s gate is green.

## What is already done

The 21 use cases are in the app. Approve-now and the post-event report now match the server (commit `550dbe7`). Do not re-open that unless it regresses.

## What is still open (already assigned below)

| Close-up | Owner |
|---|---|
| Mail for OC ask, invite, letter ready | Person 1 |
| Welcome wizard still opens after onboarding; `/no-branch?branch=` ignored | Person 1 |
| `assignBranchOfficer` should require the person already in the branch | Person 1 |
| Role on “ask to join” and on accept | Person 2 |
| Task moves missing from the activity feed | Person 2 |
| Volunteer “ready to lead” on feedback (today only ExCom verify) | Person 2 + 3 |
| Rejected service letter cannot be asked again the same year | Person 3 |
| Phone / university on profile | Person 3 |

Google sign-in and Polar billing stay **off** until T3 is green. That is not in any pack as delivery work.

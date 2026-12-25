# Person 1 — Platform

**You own:** the live app, sign-in, the IEEE roster, and anything that would take the branch offline.

Read [use-cases.md](use-cases.md) UC-01 to UC-08, Phase 0 of [rollout-plan.md](rollout-plan.md), and gates T0 + the deploy rows of [testing-plan.md](testing-plan.md). You do not run events or letters. You make sure the other two can.

## Your use cases

| ID | Name | You are done when |
|---|---|---|
| UC-01 | Sign up | IEEE email, live username tick, duplicate email refused |
| UC-02 | Confirm email | Codes on in production. 15 min, 5 tries, 45 s resend. Real mail arrives |
| UC-03 | Sign in | Password works. Wrong password refused. Unverified people go to confirm |
| UC-04 | Welcome + IEEE link | Roster email verifies on welcome. Wrong member number refused |
| UC-05 | SAMIEEE import | You import. Columns confirmed on the first five rows. Paid/unpaid refreshes. Roles survive |
| UC-06 | Appoint officers | You appoint only after they signed up themselves. You never share the Student Branch password |
| UC-07 | Chapters | You turn the catalog on when Person 2 asks. You do not run the chapters |
| UC-08 | Teams | Code works. Person 2 uses it |

Google stay off. Polar stay off. `SEED_DEMO=false`.

## Rollout you run

| When | What |
|---|---|
| 16–19 Dec 2026 | Phase 0. Deploy (`web` as root). Postgres in Singapore. Env vars. Import this week’s SAMIEEE file. Health `/api/health` |
| 22 Dec–4 Jan | Buffer. No deploys that need an officer online |
| 5 Jan | ExCom can sign in. You are in the room for defects, not as Chair |
| Every push to `main` | Actions typecheck and lint. A red check never deploys |
| The day a SAMIEEE file arrives | Import it (after go-live, Membership can hand you the file; you still press import on the Student Branch account) |
| Before a general meeting | Do not push |

You hold `sliit.ieee@gmail.com`. One holder. Rotate if it leaks.

## Tests you own

T0-1 deploy · T0-2 Student Branch sign-in · T0-3 sign-up codes · T0-4 roster import · T0-6 bad member number · T0-8 Chair has their own session.

Chair (not you) repeats T0-5 and T0-7 on 19 Dec. If T0 fails, Phase 1 does not start.

Help Person 2 on T1-6 (chapters on) only for the catalog save. Help Person 3 on T2-4 (fresh import) — you press import, they spot-check paid/unpaid.

## Code still on you

1. Mail beyond the 6-digit code: OC ask, invite, letter ready / rejected. Until that ships, the others only have badges.
2. `/welcome` after `onboardedAt` should send people home. `/no-branch?branch=` should preselect that branch.
3. `assignBranchOfficer` must refuse a person who is not already in the branch (chapter and event appoint already do).

Work in `web/`. Commands: `cd web` then `npm install`, `npm run dev`, `npm run typecheck`, `npm run lint`.

## You do not

Propose or approve events. Verify hours. Issue letters. Write the member announcement. Those are packs 2 and 3.

## Handoff to the others

When T0 is green, tell Person 2: production URL, that ExCom seats exist, demo seed is off. Tell Person 3: which two roster emails to use as paid and unpaid checks.

# Handoff: roster upload fix and past volunteering

Written 23 December 2026. Branch `cloud-handoff`, cut from `volunteer-features`. The app is in `web/`.
Delete this file before the branch is merged.

## What the owner asked for

1. "when i try to upload a roster sheet of members i get an error, fix it too"
2. "can u add these data for the existing volunteers so that when they login they can check all their
   past volunteered history"
3. "if there any other details u need about them lemme know"
4. "fix these and deploy the fix"

The laptop that holds the data files and the AWS sign-in is off. So: **write and test the code in the
cloud with made-up data. The real files are loaded, and the site deployed, from the laptop.**

## Rules

- Do not deploy, and do not write to the live database, from the cloud.
- Two private files stay on the laptop: `web/.data/inbox/volunteers.xlsx` and `web/.data/inbox/roster.csv`.
  Never commit them, anything in `web/.data/` or `web/data/`, or any `.env` file. No real names, emails,
  phone numbers or member numbers in code, tests, comments, commits or this file.
- Commits read as the owner's own work: use the author of the latest commit on this branch, with no
  Co-Authored-By or Claude lines. Push to `cloud-handoff` only. Pushing to `main` deploys the old Vercel site.
- `web/AGENTS.md` is not in the repository. It says: this Next.js (16.3) differs from what you know, so
  read the guide in `web/node_modules/next/dist/docs/` before writing code.
- Plain, short wording in the app. The two looks (dark and light), phones and small laptops all have to work.

## What is done

- This branch has everything that is live on https://pilott.amplify.app since 22 December (redesign,
  volunteering, letters, awards, reports, Google sign-in, official logos). None of it was on GitHub before.
- For this task only the investigation is done. **No code for it has been written yet.**

## 1. The roster upload error: cause found, not fixed

IEEE's "Detailed View" export is called `.csv` but is **UTF-16 little-endian (first bytes `FF FE`) with
tabs between the columns**. `uploadRoster` in `web/src/actions/imports.ts` reads it with `file.text()`,
which always assumes UTF-8. Every second character becomes a NUL, Postgres refuses NUL in text, the
insert into `member_imports` throws, and the page says "Something went wrong on our side".

This follows from the file's bytes and the code. It has not been reproduced in a running app yet, so do
that first.

Plan:

- Add `decodeText(bytes: Uint8Array): string` to `web/src/lib/csv.ts`. Byte order mark first (UTF-16 LE,
  UTF-16 BE, UTF-8). Without one, NULs in every second place mean UTF-16. Otherwise strict UTF-8, and if
  that fails `windows-1252` (what Excel saves on Windows). Strip any NUL left.
- Use it in `uploadRoster` instead of `file.text()`. `parseCsv` (Papa Parse) finds the tab by itself.
  Headers in this export have spaces at the end, and `parseCsv` already trims them.
- Check the whole way: upload, column review, run import, and the member linked to an account.
- Wrap the insert so a file the database refuses gives a plain message about the file.
- `runImport` passes `keepRaw: true`, which stores every column in `ieee_members.raw`. Nothing reads
  that column, and this export has home addresses, phone numbers and gender. Suggested: keep only the
  mapped columns.

Facts about the real file: 393 rows, 43 columns, all "Active", renew year 2026 (288) or 2027 (105), no
duplicate numbers, every row has an email. Compared with the 365 already loaded: 341 in both, 52 new,
24 only in the old one. The import only adds and updates, so those 24 keep their old "Paid" status.
Do not change that without asking the owner.

## 2. Past volunteering: the plan

### The form

One row per person per event. The first sheet has all 374 answers; the other sheets are the same answers
split by event. Columns:

| Column | Use |
|---|---|
| Timestamp | Only to put events without a date in a sensible order |
| Full Name | Name shown to the ExCom until the person signs up |
| SLIIT Registration No | Matching |
| IEEE Membership Number | Matching. Two thirds are "N/A", "I/A" and similar. Numbers arrive as `123456789.0` |
| Email Address | Matching. A few are blank or mistyped |
| Contact Number | Fills an empty phone on the person's own profile |
| Enrolled Faculty | Fills an empty programme. Typed "Faulty of …" in the form |
| Year of Study | Not used: nothing says which year it was given for |
| Profile Picture Upload | Google Drive links only the form's owner can open. Not used |
| Organizing Unit(s) | Which chapter ran the event, by majority (see below) |
| Volunteer Opportunity | The event |
| Assigned Team, Role in Project | The role |

374 answers come from about 248 people (same registration number, email or member number = same person).
39 times someone answered twice for one event, usually for two teams. 79 of the 248 are on the roster.

### Why it cannot go straight into the existing tables

`event_volunteers` needs a `user_id`, and most of these people have no account yet. Making accounts for
them would clash with sign-up and put people in the directory who never joined. So the history waits and
attaches itself when its owner proves who they are.

### Tables (new Drizzle migration `0014`, then `node scripts/amplify-migrations.mjs`)

`past_volunteers`: `id`, `branch_id` (cascade), `full_name`, `emails text[]`, `student_ids text[]`,
`member_numbers text[]`, `phone`, `faculty`, `user_id` (null until claimed, **cascade**, so deleting an
account deletes this too), `claimed_at`, timestamps.

`past_volunteer_seats`: `id`, `volunteer_id` (cascade), `event_id` (cascade), `role`, unique on
(`volunteer_id`, `event_id`).

### Events

One `events` row per project, matched by title so a second run reuses it. `status = 'completed'`,
`starts_at` empty, `type = 'other'`, `created_at` = the first answer's time, because reports and lists
fall back to `created_at` when there is no date. Organising chapters go in `event_chapters` and
`events.chapter_id`:

| Chapter | Events |
|---|---|
| Student Branch (none) | IEEE Day/Tessera, TransitionX, LegacIEEE |
| IAS | IEEE IAS SLIIT Editorial, Path to Internship 2026, Industry360, IAS Odyssey, Techpulse, IndustryCast, Solace, Leadspring 2.0 |
| RAS | IEEE RAS SLIIT Magazine Team, EmbedX 2.0, Battle Arena, Electroverse 2.0 |
| PES | Lumora 2.0 |
| CS | Cybershield 5.0, SLIITXtreme 5.0 |
| EMBS | CellSpell 2.0 |

Skip a chapter the branch does not have, and say so in the output. Do not invent dates, hours or types.

### Roles

Plain text in `event_volunteers.role`. **Never `role_assignments`**: people typed these roles
themselves, and a team lead or committee seat there gives real permissions.

- "Finance" + Lead / Co Lead / Member → "Finance team lead" / "Finance team co-lead" / "Finance team member"
- Chairperson (also typed "Chairpersion") and Vice Chair → just that title
- "Journalist" + Member → "Journalist"; "Program/Coordination" → "Program and coordination team …"
- Two teams on one event → both, the more senior first, joined with ", "

### Claiming (`web/src/lib/past-volunteering.ts`)

`claimPastVolunteering(db, userId)`. Only for a confirmed email, never the Student Branch account, and
only if the person is in that branch. It matches an unclaimed row when:

- the account's email is in `emails`, or
- the account's email is `<registration no>@my.sliit.lk` and that number is in `student_ids`, or
- the account is linked to the roster (`ieee_member_id` set) and its number is in `member_numbers`.

A number somebody only typed proves nothing and must not match. In one transaction: set `user_id` where
it is still null (two sign-ins at once), insert `event_volunteers` rows as `registered` with
on-conflict-do-nothing, fill empty `phone` and `degree_program`, then send one notification linking to
`/volunteer`. A failure is logged and never stops a sign-in.

Call it from `linkByConfirmedEmail` in `web/src/lib/roster.ts` (every sign-up path uses it, and it must
run whether or not a roster row was found), after a match in `linkAccounts`, after
`linkMemberNumber` and `reverifyMembership` in `web/src/actions/auth.ts`, and in `joinBranch` in
`web/src/actions/roles.ts`.

### Loading script

`web/scripts/import-past-volunteers.ts <file.xlsx>`, using `web/src/lib/xlsx.ts`. One transaction, safe to
run again (update people whose keys overlap, add new seats, hand new seats to people who already claimed),
a dry run that only prints counts, and at the end it claims for accounts that already exist. A second
option should load a roster file with `importRoster`, writing a `member_imports` row so it appears in
the upload history. Printed output: counts only, no people.

### Screens

- Event page, for the people running the event: a card with the names and roles still waiting for an
  account. For the SB ExCom also a "Link to account" action, for someone who signed up with another email.
- A finished event without a date must not say "Date to be decided". Say "Date not added yet":
  `project-tile.tsx`, `record.tsx`, `u/[userId]/page.tsx`, the event page.
- Volunteers then see "How did it go? Add my hours" for these events, and the ExCom verifies. That is how
  the missing hours come in, so leave the events open (`closed_at` empty).
- Add a line to `web/src/app/privacy/page.tsx`: the branch's volunteer form is kept until its owner signs up.

## 3. Details to ask the owner for

- The date (and place) of each of the 19 events
- Hours per person, or per role, or whether volunteers should write their own
- Whether every one of the 19 is over
- Who chaired each event, since only a few answers say so
- What kind of event each one is, and whether the chapter table above is right
- Whether "IEEE Day/Tessera" is one event or two
- The profile photos, if they are wanted: the Drive folder has to be shared or downloaded
- Whether the 24 people missing from the new roster should stop showing as paid

## How to run and test

Node 24. From `web/`:

```bash
npm ci
node node_modules/typescript/bin/tsc --noEmit
node node_modules/eslint/bin/eslint.js src scripts
npm run dev          # http://localhost:3000, with an embedded database in web/.data
npm run build
```

Copy `.env.example` to `.env` and set `OWNER_EMAIL`, `OWNER_PASSWORD` (made up) and `SEED_DEMO=true` for demo
people and events. The README explains the rest. `web/samples/ieee-members-sample.csv` is a made-up
roster; save a copy as UTF-16 with tabs to reproduce the upload error.

The browser tests used so far are Playwright scripts on the laptop and are not in the repository. Cover at least:

- The upload with UTF-16 LE, UTF-16 BE, UTF-8 with and without a mark, Windows-1252 and .xlsx, plus an empty
  file and a file that is not a roster
- Claiming by email, by SLIIT address and by a verified member number; a typed number that must **not**
  claim; two sign-ins at once; a second run of the script; an account that is removed from the branch or deleted
- That an imported "lead" or "chairperson" cannot edit the event, add tasks or verify hours
- The event page, record, public profile, CV and appreciation letter with an event that has no date
- Phone (375 and 320 wide) and laptop, dark and light, with no console errors

## Deploy, from the laptop only

1. `git fetch`, check out `cloud-handoff`, `npm ci` if the packages changed, then the checks above.
2. `aws login`. It needs an AWS CLI that has the `amplifygen3` commands (see the README).
3. From `web/`, back up the live database first:
   `aws amplifygen3 db dump --app pilott --env production --output-file .data/backups/<date>.sql`
4. `aws amplifygen3 deploy --app pilott --region ap-south-1 --env production`. The new migration runs by itself.
   Never use `--allow-destroy`. Builds count towards 5 free computing hours a month.
5. Run the loading script against the live database with that environment's `AMPLIFY_*` values: dry run
   first, compare with the counts in this file, then for real.
6. Check the live site as a visitor. The owner signs in, not the assistant.

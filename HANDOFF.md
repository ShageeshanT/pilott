# Handoff: roster upload fix and past volunteering

Written 23 December 2026, updated the same day when the code was finished. Branch `cloud-handoff`, cut from
`volunteer-features`. The app is in `web/`. Delete this file before the branch is merged.

**Where it stands:** both pieces are built and tested with made-up data. Nothing is deployed, and no live
database was touched. What is left happens on the laptop: load the two real files and deploy (next section).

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

## On the laptop: deploy, then load the real files

Run everything from `web/`, one step at a time. Deploy first: the new tables come with it.

1. Get the branch and check it.

   ```bash
   git fetch origin cloud-handoff && git switch cloud-handoff && git pull
   npm ci
   npm test
   node node_modules/typescript/bin/tsc --noEmit
   node node_modules/eslint/bin/eslint.js src scripts tests
   npm run build
   ```

2. Sign in to AWS, and back up the live database. Put today's date in the name.

   ```bash
   aws login
   aws amplifygen3 db dump --app pilott --env production --output-file .data/backups/2026-12-24.sql
   ```

3. Deploy. Migration `0014` (`migrations/20261222192602_past_volunteers.sql`) runs by itself. Never use
   `--allow-destroy`.

   ```bash
   aws amplifygen3 deploy --app pilott --region ap-south-1 --env production
   ```

4. Put the live environment's four values in `web/.data/live.env` (never committed, never uploaded):
   `AMPLIFY_BACKEND_BRANCH_ARN`, `AMPLIFY_DATABASE_HOST`, `AMPLIFY_DATABASE_PORT`, `AMPLIFY_DATABASE_NAME`. They are
   the ones `scripts/setup-db.ts` ran with. The password is made from the `aws login` of step 2.

5. **Dry run.** Saves nothing.

   ```bash
   npx tsx --env-file=.data/live.env scripts/import-past-volunteers.ts .data/inbox/volunteers.xlsx --roster .data/inbox/roster.csv
   ```

   The first line has to say `Database: Amplify, …`. If it says "the embedded one on this computer", stop.
   Then compare:

   | Line | Expected |
   |---|---|
   | Member list: Rows / New / Updated / Skipped | 393 / 52 / 341 / 0 |
   | In Pilott but not in this file | 24 |
   | Answers / Rows left out | 374 / none |
   | People | about 248. A few more is fine (see "Who is the same person") |
   | Places on events, plus answered again | together 374, about 335 + 39 |
   | Events | 19, all "new", none "not in the chapter table" |

   If a line says "the branch has no PES chapter in Pilott" (or another one), add that chapter on the site first
   and do the dry run again. The script never changes an event that is already there, so it would not be fixed later.
   If an event says "already there, not finished", someone made one with the same title: look at it first.

6. **For real**, the same with `--write`. Then run step 5 once more: everything has to say 0 new.

   ```bash
   npx tsx --env-file=.data/live.env scripts/import-past-volunteers.ts .data/inbox/volunteers.xlsx --roster .data/inbox/roster.csv --write
   ```

7. Delete `web/.data/live.env`. Look at the live site as a visitor. The owner signs in, not the assistant.

The member list can also be uploaded on the site instead (Admin console → Imports), now that it works. Then
leave out `--roster` above. Do that before step 5, because the list proves member numbers.

## What was built

### 1. The roster upload

- The error was reproduced first: the UTF-16 copy of the sample gave "Something went wrong on our side", and the
  insert into `member_imports` was what failed.
- `decodeText` in `src/lib/csv.ts` reads UTF-16 (both kinds, with and without a mark), UTF-8 and Windows-1252.
  `src/lib/roster-file.ts` reads a member list for the upload and for the script. What is inside decides, not
  the file's name.
- Empty, damaged and wrong files each get a plain sentence.
- **Not in the first handoff:** a failed insert repeats every value it was given, so each failed upload very
  probably wrote the whole member list, with home addresses, into the live server's log. The new code logs only
  the error's code. Consider clearing those logs, or letting them expire.
- Only the mapped columns are kept. `ieee_members.raw` is now always empty, and loading the list again clears what an
  earlier upload left there.

Facts about the real file: 393 rows, 43 columns, all "Active", renew year 2026 (288) or 2027 (105), no
duplicate numbers, every row has an email. Compared with the 365 already loaded: 341 in both, 52 new,
24 only in the old one. The import only adds and updates, so those 24 keep their old "Paid" status.
Do not change that without asking the owner.

### 2. Past volunteering

- Tables `past_volunteers` and `past_volunteer_seats`, as planned.
- `src/lib/volunteer-form.ts` reads the form, `src/lib/past-volunteers-load.ts` loads it,
  `src/lib/past-volunteering.ts` hands it to its owner, `scripts/import-past-volunteers.ts` is the command.
- Claiming runs after every way of proving who you are: sign-up, Google, an emailed link, "Verify" and
  "Continue" on the welcome page, "Verify now" on the profile, a member list import, joining the branch, and being let back in.
- The event page has a card "Not signed up yet" with names and roles for the people running the event. The SB
  ExCom also has "Link to account".
- Finished events without a date say "Date not added yet" everywhere, and the tile says "Past" instead of "TBD".
- Privacy page: a paragraph on the volunteer form.
- Tests in `web/tests/` (`npm test`). README updated.

### Who may claim what

Needs a confirmed address and a seat in the branch, never the Student Branch account, and one of:

1. The account's address is on the form. If a **different** registration number stands beside a SLIIT address, the
   name has to fit too (someone filled the form in for a friend).
2. The address is `<registration no>@my.sliit.lk`, that number is on the form, **and the name fits**.
3. The roster has the account's member number under its address, that number is on the form, **and the name fits**.

"The name fits" means one word in common. This is stricter than the first plan: one mistyped digit is another real
student's number. Whoever it wrongly stops, the ExCom links by hand.

### Who is the same person

Two things in common (email, registration number, member number) are enough. With only one, the names have to agree.
An email or number that ends up under two people opens neither history. So "People" can come out a little above 248.

## Decisions made without the owner

- The script does a dry run unless you add `--write`.
- An event that is already in Pilott with the same title is used as it is: its status, chapter and dates stay.
- Chairpersons from the form get the word "Chairperson", never "Chair", which is what the "Chaired an event" badge
  looks for. They wrote it themselves.
- Names typed all in capitals are written the usual way.
- "Phone" is now on the profile page, marked "Not shown to anyone". Without the field, the number from the form
  would have been invisible to its owner, and every save of the profile wiped it (the university too).
- Undated events are ordered by when their first answer came in.
- A past event nobody is on yet says "Nobody added yet" instead of "0 people ran it".

## Not finished, not tested, good to know

- **Not tested: the two real files, and Amplify itself** (its database, its emailed links, the deploy). Google
  sign-in was tested with the app's own stand-in. Clerk was not tested; it uses the same code after sign-in.
- Hours for an event without a date count in the year they are written down. **Add the dates before people start**, or
  old work lands in 2026/27.
- The ExCom's Home will ask for a report on each of the 19 events, and the past events have a "File report" button.
- Linking the wrong account can't be undone with one button: take the person off each event, add the right one.
- If someone deletes their account and the script runs again with the same file, their answers come back as "not
  signed up yet". Take their rows out of the file first. The same for a renamed event: it would be made again.
- An upload that was never run keeps the whole file, addresses included, until it is run or deleted under Imports.
- With `EMAIL_CODES=off` and no Amplify, anyone can sign up with any address, and so claim. That was already so for
  IEEE membership. The live site proves every address.
- The browser tests are not in the repository, as before. `npm test` is.

## Details to ask the owner for

- The date (and place) of each of the 19 events. First, see above.
- Whether every one of the 19 is over
- Hours per person or per role, or whether volunteers write their own (as it works now)
- Who chaired each event, since only a few answers say so
- What kind of event each one is (all "Other" now), and whether the chapter table in
  `src/lib/past-volunteers-load.ts` is right
- Whether "IEEE Day/Tessera" is one event or two
- The profile photos, if they are wanted: the Drive folder has to be shared or downloaded
- Whether the 24 people missing from the new roster should stop showing as paid

## Raw test output

Node 24, 23 December 2026, made-up people only. The uploads, journeys and screens ran before the last commit, which
only changed numbers in the tests and one comment.
A few checks failed on the way because the browser script itself was wrong (a wrong link, a page read before it had
loaded). Those scripts were corrected; no check was dropped. One was worded wrongly: the profile page never shows the member
number, so it now checks "Verified · paid 2026" there, and the number in the registry.

```text
$ tsc --noEmit
tsc: exit 0
$ eslint src scripts tests
eslint: exit 0
$ npm run build
build: exit 0

$ TEST_POSTGRES=… npm test        (Postgres 16)
✔ by the address they signed up with, whatever name they use (1273.175841ms)
✔ by the registration number inside a SLIIT address (65.852665ms)
✔ by a member number the roster has under their address, and by an import that comes later (77.258227ms)
✔ a number someone only typed opens nothing (56.581823ms)
✔ addresses that only look like the right one (53.290279ms)
✔ nothing for an address nobody confirmed, for the branch account, or for someone outside the branch (38.481514ms)
✔ a wrong digit in the form does not give the events to whoever has that number (39.878955ms)
✔ a form filled in for a friend stays the friend's (34.964518ms)
✔ a number two people wrote down opens neither history, and each still gets their own (40.488925ms)
✔ two accounts at the same moment: one gets it, once (73.131997ms)
✔ two accounts and an officer, all held at the same point: still only one gets it (94.802083ms)
✔ a second run changes nothing, and a longer file adds only what is new (152.049853ms)
✔ the script hands events to people who already have an account (62.661996ms)
✔ a dry run leaves nothing behind (33.72218ms)
✔ events: the right chapter, finished, no date, and one that is there already stays as it was (41.75084ms)
✔ a lead or a chairperson from the form can't run the event (76.427164ms)
✔ the ExCom links someone by hand, once (53.188748ms)
✔ deleting the account deletes the history, and removing someone from the branch keeps it (90.472554ms)
✔ a seat they already have on the event stays as it is (53.679632ms)
✔ something going wrong never stops a sign-in, and leaves no names in the log (26.08468ms)
✔ UTF-16 LE with its mark (the IEEE export) (13.849548ms)
✔ UTF-16 BE with its mark (4.357942ms)
✔ UTF-16 LE without a mark (2.573373ms)
✔ UTF-16 BE without a mark (0.498202ms)
✔ UTF-8 (6.295355ms)
✔ UTF-8 with its mark (0.600872ms)
✔ Windows-1252 (0.557983ms)
✔ a stray NUL is dropped, because the database refuses it (0.16666ms)
✔ an empty file, and one that is cut off halfway through a letter (0.457697ms)
✔ a picture is not text (0.332717ms)
✔ member numbers as Excel leaves them, and everything that is not one (1.240907ms)
✔ registration numbers and SLIIT addresses (0.491683ms)
✔ roles in plain words, never one that means something to the app (1.347578ms)
✔ names (0.964608ms)
✔ answers of one person come together (1.433724ms)
✔ two people stay apart when only a number, or an address someone else used, ties them (0.804314ms)
✔ a row of the file as it comes out of Excel (1.653638ms)
✔ a file that is not the form says what is missing (0.475045ms)
ℹ tests 38
ℹ pass 38
ℹ fail 0
ℹ skipped 0

$ npm test                        (in memory)
﹣ two accounts and an officer, all held at the same point: still only one gets it (3.390459ms) # needs a real Postgres (TEST_POSTGRES)
ℹ tests 38
ℹ pass 37
ℹ fail 0
ℹ skipped 1

# each guard taken out in turn: does a test notice?
CAUGHT  typed number counts -> a number someone only typed opens nothing
CAUGHT  no name check on numbers -> a form filled in for a friend stays the friend's | a wrong digit in the form does not give the events to whoever has that number
CAUGHT  friend's address accepted -> a form filled in for a friend stays the friend's
CAUGHT  unconfirmed address accepted -> nothing for an address nobody confirmed, for the branch account, or for someone outside the branch
CAUGHT  branch account accepted -> nothing for an address nobody confirmed, for the branch account, or for someone outside the branch
CAUGHT  any it...@ address proves the number -> addresses that only look like the right one | registration numbers and SLIIT addresses
CAUGHT  shared keys kept -> a number two people wrote down opens neither history, and each still gets their own | a second run changes nothing, and a longer file adds only what is new
CAUGHT  taken rows can be taken again -> two accounts and an officer, all held at the same point: still only one gets it | two accounts at the same moment: one gets it, once
CAUGHT  one shared number is enough to merge -> a number two people wrote down opens neither history, and each still gets their own | a second run changes nothing, and a longer file adds only what is new | two people stay apart when only a number, or an address someone else used, ties them

# uploads, in the browser, on the production build
PASS  upload utf16le.csv: review page, member number column found  (12 rows)
PASS    utf16le.csv: "Zoë’s" is spelled right
PASS  upload utf16be.csv: review page, member number column found  (12 rows)
PASS    utf16be.csv: "Zoë’s" is spelled right
PASS  upload utf16le-nomark.csv: review page, member number column found  (12 rows)
PASS    utf16le-nomark.csv: "Zoë’s" is spelled right
PASS  upload utf16be-nomark.csv: review page, member number column found  (12 rows)
PASS    utf16be-nomark.csv: "Zoë’s" is spelled right
PASS  upload utf8.csv: review page, member number column found  (12 rows)
PASS    utf8.csv: "Zoë’s" is spelled right
PASS  upload utf8-mark.csv: review page, member number column found  (12 rows)
PASS    utf8-mark.csv: "Zoë’s" is spelled right
PASS  upload cp1252.csv: review page, member number column found  (12 rows)
PASS    cp1252.csv: "Zoë’s" is spelled right
PASS  upload roster.xlsx: review page, member number column found  (12 rows)
PASS    roster.xlsx: "Zoë’s" is spelled right
PASS  upload xlsx-called-csv.csv: review page, member number column found  (12 rows)
PASS    xlsx-called-csv.csv: "Zoë’s" is spelled right
PASS  upload odd-nul.csv: review page, member number column found  (12 rows)
PASS  upload detailed-view.csv: review page, member number column found  (393 rows)
console errors: []
20 passed, 0 failed
PASS  upload empty.csv: refused in plain words  (Choose a CSV or Excel file.)
PASS  upload only-mark.csv: refused in plain words  (The file has no rows. Check that the first line contains column headers.)
PASS  upload header-only.csv: refused in plain words  (The file has no rows. Check that the first line contains column headers.)
PASS  upload cut-off.xlsx: refused in plain words  (This Excel file can't be opened. It may be damaged. Open it in Excel, save a new copy as .xlsx, and upload that.)
PASS  upload picture.csv: refused in plain words  (This file is not a CSV or an Excel .xlsx file. Open it in Excel, save it as .xlsx, and upload that.)
PASS  upload old-excel.csv: refused in plain words  (This file is not a CSV or an Excel .xlsx file. Open it in Excel, save it as .xlsx, and upload that.)
PASS  upload not-a-roster.csv: cannot be run without a member number column
PASS  upload prose.csv: cannot be run without a member number column
console errors: []
8 passed, 0 failed
PASS  before the import the welcome page knows no membership
PASS  12 new members, 1 account verified
PASS  the registry shows the name with its accent
PASS  the member's own profile says verified, with the year from the file
PASS  someone who signs up after the import is linked at once
console errors: []
5 passed, 0 failed

# customer journeys, in the browser, on the production build
== j1
PASS  sign-up: the welcome page has her faculty filled in  (Faculty of Engineering)
PASS  home asks how her past events went
PASS  the bell says what happened  (3 past events are on your record)
PASS  the bell leads to her record with the events and roles
PASS  her record says 'Date not added yet', never 'to be decided'
PASS  a 'Chairperson' from the form can't edit, appoint, add teams, tasks or volunteers
PASS  she does not see who is still waiting
PASS  the event page: date, place and chair wording
PASS  the event page asks for her hours
PASS  the hours page to verify others is closed to her  (http://localhost:3000/b/sliit/hours)
PASS  the list of past events
PASS  she sends in her hours
PASS  the ExCom sees them
PASS  verified, and on her record
PASS  her public profile
PASS  the CV (PDF) opens  (21433 bytes)
PASS  the ExCom gets the letter request
PASS  the letter (PDF) opens  (21426 bytes)
console errors: []
18 passed, 0 failed
== j2
PASS  by SLIIT address: her events are there
PASS  two teams on one event, the senior one first
PASS  a typed member number, even with the right name: nothing
PASS  tried again from the profile page: still nothing
PASS  a registration number at gmail.com proves nothing
PASS  the number's owner, proven by the roster: their events are there
PASS  another address than on the form: nothing yet
PASS  the ExCom sees who is waiting, with roles
PASS  the dialog shows what they wrote on the form
PASS  people with the same name come first
PASS  without picking anyone nothing is sent
PASS  linked  (Ruwan Bandara now has 2 more events on their record.)
PASS  Ruwan has all of his events, not only this one  (2)
PASS  he is gone from the waiting list and on the volunteers list
PASS  the same request from a volunteer is refused
PASS  and changed nothing
PASS  the list is as long as before
PASS  signed out: refused too
PASS  the chapter ExCom sees names and roles on its own event, and no link button
PASS  what people wrote on the form is not even in the page
PASS  on another chapter's event it sees nothing
PASS  a volunteer sees nothing
console errors: []
22 passed, 0 failed
== j3
PASS  claimed by email, whatever the name  (1)
PASS  the phone number is on the profile, for its owner to see  (0770000009)
PASS  saving the profile keeps the phone number
PASS  and it can be taken off
PASS  removed from the branch: the door is closed
PASS  what they did stays on their record
PASS  another one, claimed
PASS  deleted: signing up again with the address brings nothing back
console errors: []
8 passed, 0 failed
== j4
PASS  a first Google sign-in brings the past events along  (1)
PASS  a SLIIT address through Google
PASS  an address Google has not verified gets no account  (?google=unverified)
PASS  not on the form yet
PASS  asking is not enough
PASS  let back in: the events are theirs
console errors: []
6 passed, 0 failed

# every changed screen, three widths, both looks
PASS  excom, dark, 320 wide: event, past, home, chapter, reports
PASS  excom, light, 320 wide: event, past, home, chapter, reports
PASS  excom, dark, 375 wide: event, past, home, chapter, reports
PASS  excom, light, 375 wide: event, past, home, chapter, reports
PASS  excom, dark, 1280 wide: event, past, home, chapter, reports
PASS  excom, light, 1280 wide: event, past, home, chapter, reports
console errors: []
6 passed, 0 failed
PASS  member, light, 320 wide: event, record, public, profile, bell, letters, privacy
PASS  member, dark, 320 wide: event, record, public, profile, bell, letters, privacy
PASS  member, light, 375 wide: event, record, public, profile, bell, letters, privacy
PASS  member, dark, 375 wide: event, record, public, profile, bell, letters, privacy
PASS  member, light, 1280 wide: event, record, public, profile, bell, letters, privacy
PASS  member, dark, 1280 wide: event, record, public, profile, bell, letters, privacy
console errors: []
6 passed, 0 failed
```

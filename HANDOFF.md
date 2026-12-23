# Handoff: roster upload fix and past volunteering

Written 23 December 2026, last updated that evening. Branch `cloud-handoff`, cut from `volunteer-features`.
The app is in `web/`. Delete this file before the branch is merged.

**Where it stands:** everything is built, tested with made-up people and pushed. Nothing is deployed, and no live
database was touched. What is left happens on the laptop: sync, back up, deploy, load. "On the laptop" below is
written so that someone who has seen nothing else can do it.

## What the owner asked for

1. "when i try to upload a roster sheet of members i get an error, fix it too"
2. "can u add these data for the existing volunteers so that when they login they can check all their
   past volunteered history"
3. "if there any other details u need about them lemme know"
4. "fix these and deploy the fix"
5. With the branch's IEEE vTools list: "the dates are here update everything and make everything work fine", and yes to
   adding the events outside the 19 projects too
6. "sync and redeploy when i turn on my lap"
7. The chairs of the events, by name ("Ignore all phone numbers pls just use the names")

The laptop that holds the data files and the AWS sign-in is off. So: **write and test the code in the
cloud with made-up data. The real files are loaded, and the site deployed, from the laptop.**

## Rules

- Do not deploy, and do not write to the live database, from the cloud.
- Three private files stay out of the repository: `web/.data/inbox/volunteers.xlsx` and `web/.data/inbox/roster.csv`
  (only on the laptop), and `web/.data/inbox/chairs.json` (see step 1). Never commit them, anything in `web/.data/` or `web/data/`, or any `.env` file. No real names, emails,
  phone numbers or member numbers in code, tests, comments, commits or this file.
- Commits read as the owner's own work: use the author of the latest commit on this branch, with no
  Co-Authored-By or Claude lines. Push to `cloud-handoff` only. Pushing to `main` deploys the old Vercel site.
- `web/AGENTS.md` is not in the repository. It says: this Next.js (16.3) differs from what you know, so
  read the guide in `web/node_modules/next/dist/docs/` before writing code.
- Plain, short wording in the app. The two looks (dark and light), phones and small laptops all have to work.

## On the laptop: deploy, then load the real files

Run everything from `web/`, one step at a time, and stop when a result is not what is written here. The owner has
asked for all of it. Deploy first, then load: the new tables come with the deploy.

You need Node 24, the repository, the three private files in `web/.data/inbox/`, and an AWS CLI with the
`amplifygen3` commands. The README has a section on this hosting.

1. Get the branch and check it. First `git status`: if something on the laptop is not committed, keep it (a branch of
   its own, or `git stash`) and tell the owner. Never throw it away.

   ```bash
   git fetch origin cloud-handoff && git switch cloud-handoff && git pull
   npm ci
   npm test
   node node_modules/typescript/bin/tsc --noEmit
   node node_modules/eslint/bin/eslint.js src scripts tests
   npm run build
   ```

   Then put the chairs' names in `web/.data/inbox/chairs.json`. They are in the owner's Pilott chat, and as a file of that
   name in its files. The owner sent phone numbers with them and asked to ignore those: use none. It looks like this, with
   titles as in `scripts/past-events.json`:

   ```json
   { "TransitionX": ["First name", "First name"], "Solace": ["First name"] }
   ```

2. Sign in to AWS (the owner does that in their browser), and back up the live database. Put today's date in the name.
   The dump needs Docker running, or `--pg-dump` with the path of a local `pg_dump`. After 7 days without a visit the
   database is paused: `aws amplifygen3 backend resume --app pilott` wakes it.

   ```bash
   aws login
   aws amplifygen3 db dump --app pilott --env production --output-file .data/backups/2026-12-24.sql
   ```

   Look at the file: it has to end properly and hold `ieee_members` rows. No backup, no deploy.

3. Deploy. Migrations `0014` (`migrations/20261222192602_past_volunteers.sql`) and `0015`
   (`migrations/20261223144931_chair_names.sql`, one new column) run by themselves. Never use
   `--allow-destroy`.

   ```bash
   aws amplifygen3 deploy --app pilott --region ap-south-1 --env production
   ```

4. Put the live environment's four values in `web/.data/live.env` (never committed, never uploaded):
   `AMPLIFY_BACKEND_BRANCH_ARN`, `AMPLIFY_DATABASE_HOST`, `AMPLIFY_DATABASE_PORT`, `AMPLIFY_DATABASE_NAME`. They are
   the ones `scripts/setup-db.ts` ran with, so they may still be in `web/.data/`. If not, `aws amplifygen3 backend help`
   should say how to print them (not tried from the cloud). The password is made from the `aws login` of step 2.

5. **Dry run.** Saves nothing.

   ```bash
   npx tsx --env-file=.data/live.env scripts/import-past-volunteers.ts .data/inbox/volunteers.xlsx --roster .data/inbox/roster.csv --events --chairs .data/inbox/chairs.json
   ```

   The first line has to say `Database: Amplify, …`. If it says "the embedded one on this computer", stop.
   Then compare:

   | Line | Expected |
   |---|---|
   | Member list: Rows / New / Updated / Skipped | 393 / 52 / 341 / 0 |
   | In Pilott but not in this file | 24. They stay |
   | Of those, paid until now and shown as unpaid | 24 |
   | Answers / Rows left out | 374 / none |
   | People | about 248. A few more is fine (see "Who is the same person") |
   | Places on events, plus answered again | together 374, about 335 + 39 |
   | Events (the 19 projects on the form) | 19, all "new", LegacIEEE and Leadspring 2.0 "still ahead", none "not in scripts/past-events.json" |
   | Events in the file, besides the projects | 128: "New" and "Already in Pilott" together |
   | Projects nobody filled the form in for | BioForgeX. If the form does have it: "none", and 20 events above |
   | Without a date | IEEE IAS SLIIT Editorial, Solace, Leadspring 2.0, IEEE RAS SLIIT Magazine Team, Battle Arena, BioForgeX |
   | Chairs: Events / names in the file | 19 / 22 |
   | Events that got their chairs now | 19 |
   | Full name found on the form | not known before: how many of the 22 wrote "Chairperson" for that event |
   | Name as given, nobody on the form fits | the other events, BioForgeX among them. Not a problem: the first name is shown |
   | Name as given, more than one fits | the first name is shown, the ExCom can write the full one |
   | Left alone | none |

   - **"The branch has no PES chapter in Pilott"** (or another one): add that chapter on the site first and do the dry run
     again. An event that is there already does not get its chapters later. The file uses WIE, CS, PES, IAS, RAS, EMBS and ComSoc.
   - **"already there, not finished":** someone made an event with the same title. Look at it before you go on.
   - **"In Pilott on the same day as an event of the file":** maybe the same event under another title. Show the owner the
     pairs. If they are the same, give the one in Pilott the title from the file, and it is used instead of a second one.

6. **For real**, the same with `--write`. Then run step 5 once more: everything has to say 0 new.

   ```bash
   npx tsx --env-file=.data/live.env scripts/import-past-volunteers.ts .data/inbox/volunteers.xlsx --roster .data/inbox/roster.csv --events --chairs .data/inbox/chairs.json --write
   ```

7. Delete `web/.data/live.env`. Look at the live site as a visitor. The owner signs in, not the assistant. Ask them to open
   one finished event, LegacIEEE and their own record, because nobody has looked at the newest screens by eye (see
   "Not finished").

If something goes wrong: the load is one transaction, so a failed run leaves nothing behind. After a wrong deploy, tell
the owner before you put the backup back, because that takes away whatever people did since.

**Waiting for the owner's yes, not a step to run:** clearing the old live server logs (see "The roster upload"). They were
asked on 23 December.

If they send a missing date: put it in `scripts/past-events.json` under "start" and run step 5 and 6 again, or type it in
on the event's page ("Add the date").

The member list can also be uploaded on the site instead (Admin console → Imports), now that it works. Then
leave out `--roster` above, and keep the box "This is the branch's full member list" ticked: it should say 24. Do that before step 5, because the list proves member numbers.

The chairs can also be loaded later, on their own: `--chairs .data/inbox/chairs.json` without the other files.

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
24 only in the old one.

**Decided by the owner on 23 December: the 24 stay, as non-paid members.** So whoever is not on the branch's full
list keeps their row, their account and their record, and shows as "Unpaid" until a list has them again. That their
membership ran out is the owner's guess, not something IEEE told us: IEEE's own last word (`status_raw`, renew year) is
left as it was.

- On the site, the review page has a box "This is the branch's full member list" with the number of people it leaves
  out. It starts switched off when more than a quarter of the paid members are missing, because the file is then
  probably only a part of the list.
- In the script it is always so, unless you add `--partial`.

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

### 3. The events: dates, places, and the other 128

- `scripts/past-events.json` holds 20 projects (the 19 on the form, and BioForgeX) and 128 other events, back to 2019, with date, place, type, organising
  chapters and where it comes from. No contact or speaker names. The branch's vTools list has 164 pages: 36 of them are
  sessions of a project (all the TransitionX workshops, for example) and stand in its description, not as events of their own.
- `src/lib/past-events.ts` loads it. An event always gets the same id, so a second run finds it even after someone renamed
  or moved it. One that somebody made by hand is found by its title and a date within 60 days. Only empty fields are ever filled in.
- Events before the current branch year (July 2026) go in **closed**: they ask nobody for a report, and nobody can add
  hours to them. The SB ExCom can reopen one. This year's, and all projects, stay open.
- **BioForgeX** was named by the owner on 23 December. Nothing about it on the branch's and chapters' sites, SLIIT's, IEEE vTools
  or by searching. It goes in without a date or place, as "Planning", because that asks nobody for a report. EMBS is taken from its name.
- LegacIEEE (24 January 2027) and Leadspring 2.0 (no date yet) go in as "Planning". They stand under "Now" on people's
  records and as "In progress" on the CV, are not on letters, and ask for no hours until someone marks them completed.
  Like every event in planning, they also show among the events to join, and count towards the limit of events at one time.
- A project with several days starts with its first session and ends with its last. Hours count in the branch year of the
  **start**: Cybershield 5.0, Path to Internship 2026 and Industry360 (and Techpulse) began before July, so they count in 2025/26.
- A date without a time is stored as midnight, and the app shows no time for it.
- The ExCom's Home has one line for all missing reports when there are more than three.

Where the dates of the 19 come from: the owner (EmbedX 2.0, CellSpell 2.0, IEEE Day/Tessera, Lumora 2.0), the event's
own site (LegacIEEE, IAS Odyssey), and vTools for the rest. The "check" lines in the file say what should be looked at:

- **Lumora 2.0:** the owner says 4 July 2026, IEEE's page "Lumora - Phase 2" 11 July. Taken as the same event.
- **IndustryCast:** taken to be IEEE's "Industry360Cast", episode 1. **Techpulse:** the launch of the 2025 issue.
- **IEEE's calendar and the text of its page disagree on the day:** CodeCon (2020), IEEE Member Registrations '20, Monthly
  Meeting May 2021, CodeCon 2.0, Synergy Springs 2025, and the TransitionX kickoff. The calendar's day is used.
- **The end in IEEE's calendar can't be right, so none is set:** SLIITXtreme 3.0 and 4.0, sysout 1.0, WebWrap 1.0, the
  Joybots launch, the second Industry360 webinar.

### 4. The chairs

- New column `events.chair_names`: names only, shown as the Chair on the event's page, in the list and in the report's CSV.
  It looks up no account and gives nobody a permission or a badge. `src/lib/chair-names.ts`, and `putChairs` in `src/lib/past-events.ts`.
- `--chairs chairs.json` fills it. The owner gave first names. The full name is used only where exactly one person who wrote
  "Chairperson" on the form **for that event** has that name as a whole word. Otherwise it stays as given. The script prints
  titles and counts, never the names.
- That these people were the chairs is read from the question the owner answered.
- An event that is closed, already has a Chair, or got other names on the site is left alone. A second run changes nothing.
- To put a person's account there: Edit on the event, "Event chair". That is a real appointment, with its permissions. Their own
  name is then not shown twice; a second chair stays by name. The field "Chaired by, without an account" beside it corrects the names.
- Someone who deletes their account takes their full name off the events too, if they had a history from the form. The privacy
  page says that a chair's name is shown to the branch.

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
- An event that is already in Pilott with the same title is used: its status, chapters and whatever is filled in stay.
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
- **Not looked at by eye:** the screens changed on the evening of the 23rd (event page and its edit form, event tiles, banner, Home). They
  were tested in the running app by what they say. The changes are words, one link and one form field, no layout.
- Hours for an event without a date count in the year they are written down.
- If an event that this loaded is deleted on the site, the next run with `--events` puts it back. Take its line out of the file first
  (and lower the 164 in `tests/past-events.test.ts`).
- The 128 other events were read from IEEE's pages by several
  assistants, and only the list of start dates was compared as a whole.
- Linking the wrong account can't be undone with one button: take the person off each event, add the right one.
- If someone deletes their account and the script runs again with the same file, their answers come back as "not
  signed up yet". Take their rows out of the file first.
- An upload that was never run keeps the whole file, addresses included, until it is run or deleted under Imports.
- With `EMAIL_CODES=off` and no Amplify, anyone can sign up with any address, and so claim. That was already so for
  IEEE membership. The live site proves every address.
- The browser tests are not in the repository, as before. `npm test` is.

## Details to ask the owner for

They got all of these in one list on 23 December. Without an answer, it stays as it is now.

- BioForgeX: is it over, when and where was it, and is it EMBS?
- Dates of Solace and Battle Arena (not found on the branch's and chapters' sites, SLIIT's news or by searching), and later
  Leadspring 2.0. Whether the two magazine teams should have a date at all
- Places of EmbedX 2.0, CellSpell 2.0 and IEEE Day/Tessera
- Hours: volunteers write their own and the ExCom checks them. Profile photos stay out.

Answered: the chairs, by name (nobody was named for the IAS Editorial). The 24 people missing from the new roster stay, as non-paid members (see "The roster upload"). The events outside
the 19 go in. IEEE Day/Tessera is taken as one event.

## Raw test output

### Later that evening: the chairs and BioForgeX

```text
tsc: exit 0   eslint: exit 0   build: exit 0
$ TEST_POSTGRES=… npm test       61 tests, 61 pass, 0 fail, 0 skipped
$ npm test  (in memory)          61 tests, 60 pass, 0 fail, 1 skipped
running app, chairs:             19 of 19 pass (dry run saves nothing and prints no names, second run changes nothing,
                                 no role or account changes, event page, list, CSV, the edit form, an appointed Chair)
running app, events:             27 of 27 pass, again on this code
signing up, claiming, linking:   41 of 41 pass, again on this code
```

### The evening of 23 December: events, dates and the rest

Made-up people, the real events. Node 24, Postgres 16, the app running in development mode.

```text
$ tsc --noEmit
tsc: exit 0
$ eslint src scripts tests
eslint: exit 0
$ npm run build
build: exit 0
$ TEST_POSTGRES=… npm test
ℹ tests 54
ℹ pass 54
ℹ fail 0
ℹ skipped 0
$ npm test                        (in memory)
ℹ tests 54
ℹ pass 53
ℹ fail 0
ℹ skipped 1

# the load with --events, then the pages, in the running app
PASS dry run saves nothing
PASS write
PASS projects and the rest are in
PASS second run: nothing
PASS events alone works too
PASS Home: one line for the reports
PASS open completed events are few
PASS past list opens
PASS upcoming list has the two that are ahead
PASS LegacIEEE: its day, no made-up hour
PASS LegacIEEE asks for no report
PASS Leadspring: date to be decided, link to add it
PASS the edit form has that field
PASS Solace: no date yet, can be added
PASS TransitionX: span and sessions
PASS an old one: closed, on vTools, can be reopened
PASS reports 2026 opens
PASS reports 2025 opens
PASS reports 2019 opens
PASS 2019/20 has nothing left to close
PASS chapter page
PASS record: what is ahead under Now, the rest under Finished
PASS asked for hours only on the finished one
PASS no hours form before it is over
PASS hours form for the finished one
PASS letter offers the finished one only
PASS a volunteer sees an old event
# signing up, claiming and linking, again on this code: 41 of 41 pass
```

### Before that

Node 24, 23 December 2026, made-up people only. Journey j4 (Google), the guards and the screens ran before the last change,
the one about people who are not on a new list; everything else ran after it.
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
✔ by the address they signed up with, whatever name they use (1656.047048ms)
✔ by the registration number inside a SLIIT address (41.161713ms)
✔ by a member number the roster has under their address, and by an import that comes later (99.134111ms)
✔ a number someone only typed opens nothing (117.594268ms)
✔ addresses that only look like the right one (150.544118ms)
✔ nothing for an address nobody confirmed, for the branch account, or for someone outside the branch (73.834036ms)
✔ a wrong digit in the form does not give the events to whoever has that number (75.120189ms)
✔ a form filled in for a friend stays the friend's (56.9607ms)
✔ a number two people wrote down opens neither history, and each still gets their own (69.796111ms)
✔ two accounts at the same moment: one gets it, once (112.890926ms)
✔ two accounts and an officer, all held at the same point: still only one gets it (155.06636ms)
✔ a second run changes nothing, and a longer file adds only what is new (198.447707ms)
✔ the script hands events to people who already have an account (74.540871ms)
✔ a dry run leaves nothing behind (33.363521ms)
✔ events: the right chapter, finished, no date, and one that is there already stays as it was (56.042732ms)
✔ a lead or a chairperson from the form can't run the event (143.506358ms)
✔ the ExCom links someone by hand, once (71.555118ms)
✔ deleting the account deletes the history, and removing someone from the branch keeps it (101.063568ms)
✔ a seat they already have on the event stays as it is (66.572833ms)
✔ something going wrong never stops a sign-in, and leaves no names in the log (46.444756ms)
✔ UTF-16 LE with its mark (the IEEE export) (9.431279ms)
✔ UTF-16 BE with its mark (3.839195ms)
✔ UTF-16 LE without a mark (4.361954ms)
✔ UTF-16 BE without a mark (0.593095ms)
✔ UTF-8 (4.096928ms)
✔ UTF-8 with its mark (1.394859ms)
✔ Windows-1252 (3.039886ms)
✔ a stray NUL is dropped, because the database refuses it (0.178397ms)
✔ an empty file, and one that is cut off halfway through a letter (1.610708ms)
✔ a picture is not text (5.241455ms)
✔ whoever is not on the full list stays, and shows as unpaid until a list has them again (2226.25294ms)
✔ a part of the list, a list with no readable numbers, and a list for no branch change nobody else (76.976858ms)
✔ another branch's members are not touched (36.497491ms)
✔ the review page counts the same people before anything is saved (33.383222ms)
✔ member numbers as Excel leaves them, and everything that is not one (3.600774ms)
✔ registration numbers and SLIIT addresses (0.494845ms)
✔ roles in plain words, never one that means something to the app (7.272603ms)
✔ names (7.012134ms)
✔ answers of one person come together (4.416501ms)
✔ two people stay apart when only a number, or an address someone else used, ties them (0.522145ms)
✔ a row of the file as it comes out of Excel (1.739705ms)
✔ a file that is not the form says what is missing (7.343052ms)
ℹ tests 42
ℹ pass 42
ℹ fail 0
ℹ skipped 0

$ npm test                        (in memory)
﹣ two accounts and an officer, all held at the same point: still only one gets it (3.927253ms) # needs a real Postgres (TEST_POSTGRES)
ℹ tests 42
ℹ pass 41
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

# who is not on a new member list, in the browser, on the production build
== j5
PASS  first list, nobody left out: no question asked
PASS  a member signs up and shows as paid
PASS  the review page says how many it leaves out, switched on
PASS  review page, 375, dark: nothing sticks out
PASS  review page, 1280, light: nothing sticks out
PASS  review page, 1280, dark: nothing sticks out
PASS  review page, 320, dark: nothing sticks out
PASS  review page, 320, light: nothing sticks out
PASS  review page, 375, light: nothing sticks out
PASS  left out: still in the registry, as unpaid
PASS  their own profile: still verified, unpaid
PASS  someone who is on the list: still paid
PASS  written in the activity log
PASS  most people missing: switched off, with a warning
PASS  so a part of the list changes nobody else
PASS  on the next list again: paid again
console errors: []
16 passed, 0 failed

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

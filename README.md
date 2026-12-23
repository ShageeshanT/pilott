<div align="center">

<img src="docs/logo.png" alt="Pilott" width="320" />

### The calm way to run an IEEE student branch

Members verified against the IEEE roster, chapters and teams in one place,
and events with a board that stays simple.

<br />

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-087EA4?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Drizzle](https://img.shields.io/badge/Drizzle-ORM-C5F74F?style=flat-square&logo=drizzle&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-embedded-4169E1?style=flat-square&logo=postgresql&logoColor=white)

<br />

<img src="docs/screenshots/landing.png" alt="Pilott landing page" width="100%" />

</div>

---

## What it is

Running a student branch means keeping a few things straight: **who is actually a member**,
**who is doing what**, **what happened at each event**, and **what each volunteer has done**.
Pilott does those and deliberately nothing else.

Built for the **IEEE Student Branch of SLIIT**, Malabe.

| | |
|---|---|
| **Verified membership** | The branch uploads the weekly SAMIEEE export (Excel or CSV). New members sign up with their IEEE email and a username, confirm the address with a 6-digit code, and are matched to the roster by that email, so the branch always knows who is a member and who has paid. |
| **Chapters and teams** | Society chapters and affinity groups, each with its own ExCom, standing teams for the year, and an organizing committee plus teams for every event. |
| **Events and tasks** | Anyone can propose an event. The ExCom approves it, the committee (Chair, Vice Chair, team leads) plans it on a three-column board, and the post-event report goes to the Section from inside the app. |
| **Volunteering** | Every member has a record: the committees and teams they sit on, the events they worked on, verified hours and skills. They join an organizing committee from the project registry (two at a time), write feedback when the event is over, and the ExCom verifies it. The record feeds a yearly service letter (PDF) and Volunteer of the Month. |

The app is dark by default. The sun button in the sidebar switches to a light look and remembers the choice.

---

## Screens

<table>
<tr>
<td width="50%"><img src="docs/screenshots/dashboard.png" alt="Branch dashboard" /><p align="center"><sub><b>Home</b> — your week at a glance</sub></p></td>
<td width="50%"><img src="docs/screenshots/board.png" alt="Task board" /><p align="center"><sub><b>Tasks</b> — drag between columns</sub></p></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/events.png" alt="Events" /><p align="center"><sub><b>Events</b> — propose, approve, report</sub></p></td>
<td width="50%"><img src="docs/screenshots/chapters.png" alt="Chapters" /><p align="center"><sub><b>Chapters</b> — societies and affinity groups</sub></p></td>
</tr>
</table>

---

## Quick start

```bash
cd web
npm install
cp .env.example .env     # then set OWNER_EMAIL and OWNER_PASSWORD
npm run dev
```

Open **http://localhost:3000**. Nothing else needs installing — the app ships with an
embedded Postgres (PGlite) stored in `web/.data/`.

On the first boot Pilott creates the database, runs the migrations and seeds:

- the IEEE society / affinity-group catalog,
- the **Student Branch account** from `.env` (the branch's own account, at the top of the hierarchy),
- the **IEEE Student Branch of SLIIT** workspace at `/b/sliit`,
- with `SEED_DEMO=true`, a few sample volunteers, teams, events and tasks so the
  workspace is not empty. They are labelled as samples and can be deleted from inside
  the app.

Delete `web/.data/` to start again from scratch.

### Configuration

| Variable | What it does |
|---|---|
| `DATABASE_URL` | Leave empty for the embedded Postgres. Set it to a Postgres or Supabase URL to use a real database — the same migrations run automatically. |
| `OWNER_EMAIL` / `OWNER_PASSWORD` | The Student Branch account created on first boot (for SLIIT: `sliit.ieee@gmail.com`). The password is never reset afterwards; any other account flagged as owner is demoted on boot. |
| `OWNER_FIRST_NAME` / `OWNER_LAST_NAME` / `OWNER_HANDLE` | Name and @handle on that account. |
| `SEED_DEMO` | `true` adds sample teams, events and tasks. |
| `EMAIL_CODES` | `on` asks new members for a 6-digit code sent to their email before anything opens. Off by default: accounts are confirmed at sign-up. |
| `SMTP_URL` | Mail server for sign-up codes, e.g. `smtps://branch%40gmail.com:app-password@smtp.gmail.com:465` (Gmail needs an [app password](https://myaccount.google.com/apppasswords)). |
| `RESEND_API_KEY` | Alternative to SMTP: send through [Resend](https://resend.com). |
| `MAIL_FROM` | Sender shown on the emails, e.g. `Pilott <no-reply@yourdomain>`. |

With `EMAIL_CODES=on` but without `SMTP_URL` or `RESEND_API_KEY` nothing is emailed: the code is printed in the server
log during local development, and shown on the confirmation page there.

### Sign-in with Google

Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` and `/login` and `/signup` show a **Continue with
Google** button above the email form. Pilott asks Google for the name, email and photo only, so
Google sets no limit on how many people can use it, and no other company is involved.

In the [Google Cloud console](https://console.cloud.google.com/auth/clients) (**Google Auth Platform**):

1. **Clients → Create client → Web application.** Under *Authorised redirect URIs* add
   `https://<your-domain>/api/google/callback` (and `http://localhost:3000/api/google/callback` to
   try it on your computer). The address has to match exactly.
2. **Branding**: home page, `https://<your-domain>/privacy`, `https://<your-domain>/terms`, and the
   authorised domain Google asks for. A logo would start a review by Google; leave it out.
3. **Audience → Publish app**, or only the test users you list can sign in.

A first Google sign-in looks the confirmed email up on the IEEE roster. A match brings the name,
member number, dues, programme and branch along, and the only thing left to answer is the username
(a free one is filled in). An address that is not on the roster joins as a volunteer. Signing in with
Google to an account that was never confirmed removes the password it had, because Google has now
proven who owns the inbox. The Student Branch account keeps its password.

#### Through Clerk instead

Leave the Clerk keys empty and Pilott keeps email-and-password sign-in on its own database, exactly
as before. Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` (see `web/.env.example`)
and Clerk runs the Google button instead of Pilott. A Clerk development instance stops at 100
people, and a production one needs a domain you own: a host's address such as `*.amplify.app` or
`*.vercel.app` will not do.

In the Clerk dashboard:

1. **User & authentication → Social connections → Google**: turn it on. A production instance
   needs your own Google OAuth client; paste the redirect URI Clerk shows into the Google Cloud
   console.
2. **User & authentication → Email, phone, username**: keep the email address as the only required
   field (no username, no phone): Pilott asks for the username itself. If Clerk ever needs an
   extra step (a second factor, a missing field), its own screens open at `/login/…` and `/signup/…`
   in Pilott's colours.
3. **Webhooks**: point one at `https://<your-domain>/api/webhooks/clerk` for `user.created`,
   `user.updated` and `user.deleted`, and set `CLERK_WEBHOOK_SIGNING_SECRET`.

Google returns to `/sso-callback`, which finishes the sign-in. Postgres still stores the branch role,
the IEEE roster link, the profile and the Student Branch flag. The first Google sign-in attaches the
Clerk id to the account with that verified email, or creates one in the branch. Attaching turns off
the account's old Pilott password and signs out its old sessions, because Google has now proven who
owns the inbox (with sign-up codes off, anyone could have registered that address). The Student
Branch account keeps its shared password. Accounts that use Google have no password to change, and
they delete themselves by typing their email; deleting also removes the person from Clerk.

Hosted Postgres is the `DATABASE_URL` already used by Railway and Vercel. An empty value keeps
the local PGlite database.

### Branch billing with Polar

Leave `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET` and `POLAR_PRODUCT_ID` empty and every branch
can propose events. Set all three and each student branch needs one Pilott subscription. The
Student Branch account is not blocked. IEEE paid/unpaid dues stay a membership fact and are not
the subscription.

Create a product in Polar (sandbox while `POLAR_SERVER=sandbox`). On the branch **Settings** page
the ExCom can subscribe or open the billing portal. Point Polar's webhook at
`https://<your-domain>/api/polar/webhook`. Set `APP_URL` to the public origin so checkout can
return to settings. A canceled subscription keeps access until the period ends. A revoked one
closes new events immediately.

### Deploy on Railway

The app deploys from this repository as one service plus a Railway Postgres database.
`web/railway.json` sets the start command, a health check at `/api/health` (the first call
runs the migrations and the first-boot setup) and restart-on-failure.

1. **New project → Deploy from GitHub repo** → pick this repository.
2. In the service's **Settings**: *Root Directory* `/web`, *Railway Config File* `/web/railway.json`
   (the config file path does not follow the root directory).
3. **+ New → Database → PostgreSQL** in the same project.
4. In the service's **Variables**:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
   | `OWNER_EMAIL` | `sliit.ieee@gmail.com` |
   | `OWNER_PASSWORD` | a strong password, 8+ characters (the first boot refuses the placeholder) |
   | `OWNER_FIRST_NAME` / `OWNER_LAST_NAME` / `OWNER_HANDLE` | `IEEE SB` / `SLIIT` / `sliit-ieee` |
   | `SEED_DEMO` | `false` (the sample accounts share a published password) |
   To turn on sign-up codes later, add `EMAIL_CODES=on`, `RESEND_API_KEY` (from
   [resend.com](https://resend.com), with a verified sending domain) and `MAIL_FROM`. Railway
   blocks outbound SMTP on the Free, Trial and Hobby plans, so `SMTP_URL` only works on Pro.
5. **Settings → Networking → Generate Domain** (or add a custom domain), then deploy.
6. Sign in with `OWNER_EMAIL` and import the roster at **Admin console → Imports**
   (the roster file is not in the repository, so it is not seeded on Railway).

Without GitHub, deploy straight from your machine: `cd web && railway up`. That upload skips
`.env` and `.data/` (see `web/.railwayignore`) but does include `web/data/sliit-roster.csv`
when it exists, so the roster seeds on the first boot.

On Railway the app refuses to start without `DATABASE_URL`, because the container's disk is
wiped on every deploy and the embedded database would lose everything.

### Deploy on AWS Amplify (free Basic plan)

The live site: <https://pilott.amplify.app>. Amplify runs the app, the Postgres database, password
sign-in and the emails, in Mumbai (`ap-south-1`). `web/amplify.jsonc` holds the settings and
`web/.amplifyignore` keeps the secrets, the roster and the local database out of the upload. You need
an AWS CLI with the `amplifygen3` commands, signed in with `aws login`. Run everything from `web/`:

```bash
aws amplifygen3 deploy --app pilott --region ap-south-1                    # the preview, with demo data
aws amplifygen3 deploy --app pilott --region ap-south-1 --env production   # the live site
```

A deploy also applies the files in `web/migrations/` that are new. After `npm run db:generate`, run
`node scripts/amplify-migrations.mjs` to add them there. A brand-new database needs its first rows
once: `scripts/setup-db.ts`, with that environment's `AMPLIFY_*` values set. The Student Branch account
then chooses its password through **Forgot password?**.

Settings and secrets (`GOOGLE_CLIENT_ID`, `CONTACT_EMAIL`…) belong to one environment each and count from
the next deploy. Pipe a secret in, so it never appears on screen or in the command history:

```bash
aws amplifygen3 var set CONTACT_EMAIL branch@example.com --app pilott --env production
aws amplifygen3 var set GOOGLE_CLIENT_SECRET --secret --app pilott --env production < secret.txt
```

What the free plan means in practice:

- After **7 days without a visit** the database pauses, and a visit does not wake it. This does:
  `aws amplifygen3 backend resume --app pilott`
- There are **no automatic backups**. Take one now and then; it holds personal data, so keep it private:
  `aws amplifygen3 db dump --app pilott --env production --output-file .data/backups/pilott.sql`
  (needs Docker running, or `--pg-dump` with the path of a local `pg_dump`)
- 100 sign-in emails a day, 1 GB of data, and about 5 hours of computing a month, builds included.

### Deploy on Vercel (free Hobby plan)

Vercel runs the app as serverless functions, which have no disk, so the embedded database
cannot be used there: it needs a hosted Postgres. Neon's free plan from Vercel's **Storage**
tab is the simplest, because it adds `DATABASE_URL` to the project by itself.

`web/vercel.json` sets the build command to `npm run build:vercel`. That runs
`scripts/setup-db.ts` first (migrations, the Student Branch account, the SLIIT branch, the
roster) and then `next build`, so the functions never repeat that work when they start.
Functions run in Singapore (`sin1`); create the database in the same region.

```bash
cd web
vercel login
vercel link                      # creates the project; the root directory is this folder
vercel integration add neon      # or Storage → Create Database → Neon in the dashboard
vercel env add OWNER_EMAIL production
vercel env add OWNER_PASSWORD production   # 8+ characters; the first build refuses the placeholder
vercel env add SEED_DEMO production        # false
vercel deploy --prod
```

`OWNER_FIRST_NAME`, `OWNER_LAST_NAME`, `OWNER_HANDLE`, `EMAIL_CODES`, `RESEND_API_KEY` and
`MAIL_FROM` work as above. A deploy from your machine skips `.env` and `.data/`
(see `web/.vercelignore`) but includes `web/data/sliit-roster.csv` when it exists, so the first
build seeds the roster. A deploy from GitHub (import the repository, *Root Directory* `web`)
does not have that file; import the roster at **Admin console → Imports** instead.

Two limits to know about: Vercel caps a request body at 4.5 MB, so a roster file larger than
that has to be split, and the Hobby plan is for personal, non-commercial use.

#### Automatic deploys

`.github/workflows/deploy.yml` runs on every push to `main`: it typechecks and lints `web/`, then
runs `vercel deploy --prod` from `web/`, the same deploy as above, built by Vercel with the
project's own environment variables. Pull requests get the checks only, and a failed check never
deploys. It needs three repository secrets under **Settings → Secrets and variables → Actions**:
`VERCEL_TOKEN` (create one at vercel.com → Account Settings → Tokens), plus `VERCEL_ORG_ID` and
`VERCEL_PROJECT_ID` (the `orgId` and `projectId` in `web/.vercel/project.json`). **Actions → CI /
Deploy → Run workflow** deploys `main` again by hand.

---

## Joining

<img src="docs/screenshots/signup.png" alt="Sign-up with a live username check" width="100%" />

1. **Sign up** with first name, last name, the email on your IEEE account, a username (checked
   live, with a green tick when it is free) and a password.
2. **Confirm the email** (only with `EMAIL_CODES=on`) with the 6-digit code we send. Until then
   the account can't open anything else. Codes last 15 minutes, allow 5 tries, and can be resent
   every 45 seconds.
3. **Welcome step**: if the email is on the roster you are verified straight away; otherwise add
   your IEEE member number. A number only links when the roster has it under the same email,
   so nobody can claim someone else's membership. Then a photo and your handles, all optional.

---

## Importing the IEEE roster

The admin console at `/owner/imports` accepts the SAMIEEE **Detailed View** export
directly, as `.xlsx` or `.csv` (IEEE's `.csv` is really UTF-16 with tabs; Pilott reads that too). Pilott guesses the column mapping, shows you the first
five rows to confirm, then:

1. upserts every member by member number,
2. links accounts whose confirmed email (or saved member number with that email) now appears,
3. refreshes paid / unpaid for everyone. If you say it is the full list, people who are not on it stay, and show
   as unpaid until a list has them again.

Members on the roster get the blue check. Paid members also get the brand ring on their
profile photo.

> **Real roster data is not in this repository.** Exports contain members' names, email
> addresses and IEEE membership numbers, so `web/data/*.csv` is gitignored. A fake sample
> with the same shape lives in [`web/samples/ieee-members-sample.csv`](web/samples/ieee-members-sample.csv).
> To seed the branch on first boot, drop your own export at `web/data/sliit-roster.csv`;
> otherwise just import it through the UI.

## Volunteering from before Pilott

`web/scripts/import-past-volunteers.ts` loads the form the branch's volunteers filled in before Pilott (one
row per person per event). Each answer waits until its owner signs up and has proven the email, the SLIIT
address or the IEEE number they wrote there; then their events and roles move onto their record. Until then
the event page lists who is still missing, and the SB ExCom can link someone who signed up with another
email. Roles from the form are plain words and never give permissions.

```bash
npx tsx --env-file=.env scripts/import-past-volunteers.ts volunteers.xlsx           # a dry run: counts only
npx tsx --env-file=.env scripts/import-past-volunteers.ts volunteers.xlsx --write   # for real
```

`--roster members.csv` loads IEEE's member list in the same go (`--partial` if it is only a part of it). `--events` also
loads the branch's other events since 2019, from `web/scripts/past-events.json`; the ones before this branch year go in
closed. That file is also where the dates, places and chapters of the form's events come from: fill in a missing date
there and run it again. `--chairs chairs.json` (`{"Title": ["Name"]}`)
writes who chaired an event on it, by name only, with no permissions; that file names people, so keep it out of the repository.
Running it again only adds what is new, and never changes what someone filled in on the site.

---

## Hierarchy and roles

```
Student Branch account (sliit.ieee@gmail.com)
└─ SB ExCom · Chair, Vice Chair, Secretary, Treasurer, …
   ├─ Standing teams · lead + members
   └─ Chapters (CS, RAS, WIE, …) · each with its own ExCom
      └─ Events · organizing committee (Chair, Vice Chair, …) + teams (lead + members)
         └─ Tasks
```

Everyone sees only what their level needs. A volunteer never has to look at an admin screen.

| Role | Sees |
|---|---|
| **Volunteer** | Home, Events (and proposing one), Tasks, Teams, People, and their own volunteering: record, project registry, service letter, awards |
| **Team member / lead** | …plus the team board; leads also add and remove members |
| **Event committee** (Chair, Vice Chair, …) | …plus running the event: its committee, teams, volunteers, board and report, and verifying volunteers' feedback |
| **Chapter ExCom** | …plus chapter approvals, the chapter committee and its teams |
| **SB ExCom** | …plus the roster, chapter selection, appointments, service-letter requests, awards and branch settings |
| **Student Branch account** | Everything, plus the admin console: roster imports, IEEE registry, branch registration, deleting accounts |

Permission logic lives in [`web/src/lib/permissions.ts`](web/src/lib/permissions.ts).

---

## Project structure

```
pilott/
├── assets/                 Brand source files (logo)
├── docs/                   README screenshots
└── web/                    The Next.js application
    ├── data/               Roster CSV for first-boot seeding (gitignored)
    ├── public/
    │   ├── brand/          Pilott logo and mark
    │   └── logos/          SLIIT branch and chapter logos
    ├── samples/            Fake roster sample
    └── src/
        ├── actions/        Server actions (auth, events, tasks, roles, imports)
        ├── app/            App Router pages
        │   ├── (auth)/     Sign in, sign up, email confirmation
        │   ├── (me)/       Profile and public profile
        │   ├── b/[slug]/   The branch workspace
        │   └── owner/      Admin console
        ├── components/
        │   ├── features/   Board, task cards, dialogs, people directory
        │   ├── layout/     App shell and sidebar
        │   ├── marketing/  Landing page, silk hero background
        │   └── ui/         Buttons, inputs, cards, badges, avatars
        ├── data/           Query helpers
        ├── db/             Drizzle schema, migrations, seeds
        └── lib/            Auth, email codes, permissions, roster matching, CSV/XLSX
```

---

## Scripts

Run from `web/`.

| Script | What |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and serve |
| `npm run typecheck` | `next typegen` + `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Tests for reading the roster, the volunteer form and the past events, and for who may claim which history. In memory; `TEST_POSTGRES=<a throwaway server>` runs them on a real Postgres |
| `npm run db:generate` | Generate a migration from the schema |

---

## Notes

- **Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Drizzle ORM,
  PGlite (embedded Postgres) or any Postgres. Sessions are plain signed cookies with
  bcrypt hashing; no third-party auth service.
- **The silk hero** on the landing page is a small WebGL shader with no 3D dependency.
  It pauses off-screen, respects `prefers-reduced-motion`, and falls back to a flat
  background where WebGL is unavailable.
- Pilott is independent of IEEE. IEEE is a trademark of the Institute of Electrical and
  Electronics Engineers.

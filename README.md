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

Running a student branch means keeping three things straight: **who is actually a member**,
**who is doing what**, and **what happened at each event**. Pilott does those three and
deliberately nothing else.

Built for the **IEEE Student Branch of SLIIT**, Malabe.

| | |
|---|---|
| **Verified membership** | The branch uploads the weekly SAMIEEE export (Excel or CSV). New members sign up with their IEEE email and a username, confirm the address with a 6-digit code, and are matched to the roster by that email, so the branch always knows who is a member and who has paid. |
| **Chapters and teams** | Society chapters and affinity groups, standing teams for the year, and an organizing committee created automatically with every event. |
| **Events and tasks** | Anyone can propose an event. Officers approve it, the OC plans it on a three-column board, and the post-event report goes to the Section from inside the app. |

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
- the admin account from `.env`, who also becomes **Chair** of the branch,
- the **IEEE Student Branch of SLIIT** workspace at `/b/sliit`,
- with `SEED_DEMO=true`, a few sample volunteers, teams, events and tasks so the
  workspace is not empty. They are labelled as samples and can be deleted from inside
  the app.

Delete `web/.data/` to start again from scratch.

### Configuration

| Variable | What it does |
|---|---|
| `DATABASE_URL` | Leave empty for the embedded Postgres. Set it to a Postgres or Supabase URL to use a real database — the same migrations run automatically. |
| `OWNER_EMAIL` / `OWNER_PASSWORD` | The platform admin created on first boot. The password is never reset afterwards. |
| `OWNER_FIRST_NAME` / `OWNER_LAST_NAME` | Name on that account. |
| `SEED_DEMO` | `true` adds sample teams, events and tasks. |
| `SMTP_URL` | Mail server for sign-up codes, e.g. `smtps://branch%40gmail.com:app-password@smtp.gmail.com:465` (Gmail needs an [app password](https://myaccount.google.com/apppasswords)). |
| `RESEND_API_KEY` | Alternative to SMTP: send through [Resend](https://resend.com). |
| `MAIL_FROM` | Sender shown on the emails, e.g. `Pilott <no-reply@yourdomain>`. |

Without `SMTP_URL` or `RESEND_API_KEY` nothing is emailed: the code is printed in the server
log, and in local development it is also shown on the confirmation page.

---

## Joining

<img src="docs/screenshots/signup.png" alt="Sign-up with a live username check" width="100%" />

1. **Sign up** with first name, last name, the email on your IEEE account, a username (checked
   live, with a green tick when it is free) and a password.
2. **Confirm the email** with the 6-digit code we send. Until then the account can't open
   anything else. Codes last 15 minutes, allow 5 tries, and can be resent every 45 seconds.
3. **Welcome step**: if the email is on the roster you are verified straight away; otherwise add
   your IEEE member number. A number only links when the roster has it under the same email,
   so nobody can claim someone else's membership. Then a photo and your handles, all optional.

---

## Importing the IEEE roster

The admin console at `/owner/imports` accepts the SAMIEEE **Detailed View** export
directly, as `.xlsx` or `.csv`. Pilott guesses the column mapping, shows you the first
five rows to confirm, then:

1. upserts every member by member number,
2. links accounts whose confirmed email (or saved member number with that email) now appears,
3. refreshes paid / unpaid for everyone.

Members on the roster get the blue check. Paid members also get the brand ring on their
profile photo.

> **Real roster data is not in this repository.** Exports contain members' names, email
> addresses and IEEE membership numbers, so `web/data/*.csv` is gitignored. A fake sample
> with the same shape lives in [`web/samples/ieee-members-sample.csv`](web/samples/ieee-members-sample.csv).
> To seed the branch on first boot, drop your own export at `web/data/sliit-roster.csv`;
> otherwise just import it through the UI.

---

## Roles

Everyone sees only what their role needs. A volunteer never has to look at an admin screen.

| Role | Sees |
|---|---|
| **Volunteer** | Home, Events, Tasks, Teams, People |
| **Team lead** | …plus the team board and team membership |
| **Chapter officer** | …plus chapter approvals, teams and officers |
| **ExCom** (branch admin) | …plus the roster, chapter selection and branch settings |
| **Platform admin** | The admin console: roster imports, IEEE registry, branch registration |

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

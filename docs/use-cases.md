# Pilott use cases

Use cases for the IEEE Student Branch of SLIIT on Pilott. Each one describes what a person is trying to finish, who is allowed to do it, and what the app does when it succeeds or refuses.

Pilott keeps four things straight: who is a member, who is doing what, what happened at each event, and what each volunteer has done. These use cases cover that scope.

## Actors

| Actor | Who they are in the app |
|---|---|
| Guest | Someone who is not signed in. |
| Volunteer | A signed-in member of the branch. Default seat after joining. |
| Team lead | Lead of a standing team or an event team. Can add and remove that team's members. |
| Event committee | Chair, Vice Chair, Secretary, Treasurer, or Committee Member of one event. Runs that event. Cannot approve, cancel, or delete it. |
| Chapter ExCom | Officer of one society chapter or affinity group (CS, RAS, WIE, and the rest). Runs that chapter and can approve its events. |
| SB ExCom | Officer of the Student Branch (Chair, Vice Chair, Secretary, Treasurer, and the other branch seats). Runs the whole branch. |
| Student Branch account | The branch's own account (`sliit.ieee@gmail.com`). Everything SB ExCom can do, plus the admin console. This account has no volunteering record of its own. |

A person can hold several seats at once. The sidebar shows the highest level they need: a volunteer never sees an admin screen.

```
Student Branch account
└─ SB ExCom
   ├─ Standing teams (lead + members)
   └─ Chapters
      └─ Events
         ├─ Organizing committee
         └─ Event teams (lead + members)
            └─ Tasks
```

## Catalogue

| ID | Name | Primary actor |
|---|---|---|
| UC-01 | Sign up | Guest |
| UC-02 | Confirm email | Volunteer |
| UC-03 | Sign in | Guest |
| UC-04 | Finish welcome and link IEEE membership | Volunteer |
| UC-05 | Import the SAMIEEE roster | Student Branch account |
| UC-06 | Appoint an officer | SB ExCom |
| UC-07 | Turn on chapters | SB ExCom |
| UC-08 | Create a team and its members | SB ExCom, Chapter ExCom, Event committee, or team lead |
| UC-09 | Propose an event | Volunteer |
| UC-10 | Approve, move, or cancel an event | SB ExCom or Chapter ExCom |
| UC-11 | Plan an event | Event committee |
| UC-12 | Work a task | Team member or above |
| UC-13 | Join an organizing committee | Volunteer |
| UC-14 | Invite or review a volunteer | Event committee |
| UC-15 | Write post-event feedback | Volunteer |
| UC-16 | Verify volunteer hours | Event committee |
| UC-17 | File the Section report | Event committee |
| UC-18 | Request a service letter | Volunteer |
| UC-19 | Issue or reject a service letter | SB ExCom |
| UC-20 | Give an award | SB ExCom |
| UC-21 | Subscribe the branch | SB ExCom |

---

## Identity

### UC-01 Sign up

**Actor:** Guest  
**Goal:** Create an account with the email on their IEEE membership.

**Preconditions**

- The guest is on the sign-up page.
- They have a first name, last name, email, a free username, and a password.

**Main flow**

1. The guest enters first name, last name, IEEE email, username, and password.
2. The app checks the username live and shows a tick when it is free.
3. The guest submits.
4. The app creates the account.
5. If email codes are off, the email is confirmed at sign-up and the guest continues to welcome (UC-04).
6. If email codes are on, the app sends a 6-digit code and opens the confirmation page (UC-02).

**Alternatives**

- **Username taken.** The tick stays off. The guest picks another handle.
- **Email already registered.** Sign-up is refused. The guest signs in instead (UC-03).

**Result:** An account exists. Nothing in the branch opens until the email is confirmed.

### UC-02 Confirm email

**Actor:** Volunteer  
**Goal:** Prove they own the inbox before the app opens.

**Preconditions**

- Email codes are on.
- A code was sent at sign-up. Codes last 15 minutes and allow 5 tries. A new code can be sent every 45 seconds.

**Main flow**

1. The volunteer enters the 6-digit code.
2. The app marks the email confirmed.
3. The app opens the welcome step (UC-04).

**Alternatives**

- **Wrong code.** The try is counted. After 5 failures they must request a new code.
- **Code expired.** They request a new one.
- **No mail server configured, and this is local development.** The code is printed in the server log and shown on the confirmation page. Production must have Resend or SMTP configured before codes are turned on.

**Result:** `email` is confirmed. The rest of the app can open.

### UC-03 Sign in

**Actor:** Guest  
**Goal:** Open their existing account.

**Preconditions**

- An account exists for that email.

**Main flow**

1. The guest enters email and password, or chooses **Continue with Google** when Clerk is configured.
2. The app opens their home. A person in the SLIIT branch lands in `/b/sliit`. A person in no branch lands on the no-branch page.
3. The Student Branch account lands with the admin console available.

**Alternatives**

- **Wrong password.** Sign-in is refused. The account is unchanged.
- **Email not confirmed.** The app sends them to the confirmation page (UC-02).
- **First Google sign-in for an email that already has a password account.** The app attaches Google to that account, turns off the old password, and signs out old sessions. The Student Branch account keeps its shared password.
- **Google sign-in for a new verified email.** The app creates an account in the branch and continues to welcome if membership is not linked yet.

**Result:** A session is open.

### UC-04 Finish welcome and link IEEE membership

**Actor:** Volunteer  
**Goal:** Be recognised as the IEEE member on the roster, without being able to claim someone else's number.

**Preconditions**

- The account email is confirmed.
- A roster has been imported (UC-05), or the volunteer will add a member number for a later match.

**Main flow**

1. If the confirmed email is already on the roster, the app verifies the account immediately and copies paid or unpaid status onto the profile.
2. If it is not, the volunteer enters their IEEE member number.
3. The app links the number only when the roster row has that number **and** the same email, and no other account already holds it.
4. The volunteer may add a photo and social handles. Both are optional.
5. The app opens the branch home.

**Alternatives**

- **Number not on the roster.** No link. They can try again after the next import.
- **Number belongs to a different email.** Refused. Nobody can claim another member's number.
- **Number already linked to another account.** Refused.

**Result:** A matched account shows the blue membership check. A paid member also shows the brand ring on their photo. Paid and unpaid refresh on every later roster import.

---

## Roster and structure

### UC-05 Import the SAMIEEE roster

**Actor:** Student Branch account  
**Goal:** Replace the branch's view of who is a member, and who has paid, with this week's SAMIEEE Detailed View export.

**Preconditions**

- Signed in as the Student Branch account.
- A `.xlsx` or `.csv` Detailed View export is ready. The file is not stored in git.

**Main flow**

1. Open **Admin console → Roster imports**.
2. Upload the file.
3. The app guesses the column mapping and shows the first five rows.
4. The account confirms the mapping and runs the import.
5. The app upserts every member by member number, links accounts whose confirmed email (or saved member number with that email) now appears, and refreshes paid or unpaid on every linked account.

**Alternatives**

- **Wrong column guess.** The account corrects the mapping before running the import.
- **File larger than 4.5 MB on Vercel.** Split the export and import the parts. Railway does not have that body limit.
- **A member's dues changed since last week.** Their profile status updates. Their roles do not.

**Result:** The IEEE registry matches the export. Newly matching accounts gain the blue check without signing up again.

### UC-06 Appoint an officer

**Actor:** SB ExCom (branch seats), or the officer who manages that scope (chapter seats, event seats)  
**Goal:** Give a member a named seat so the right screens open for them.

**Preconditions**

- The person already has an account in the branch.
- The actor manages that scope. SB ExCom appoints branch officers. Chapter ExCom appoints that chapter. The event committee appoints that event's committee.

**Main flow**

1. Open the branch, chapter, or event people list.
2. Choose the member and a seat (Chair, Vice Chair, Secretary, Treasurer, or another seat in that list).
3. The app writes the role.
4. That person's sidebar gains the screens that seat allows. A volunteer still cannot see Manage or the admin console.

**Alternatives**

- **Remove the seat.** The actor removes the role. The person keeps their account and falls back to whatever other seats they still hold. With none left, they are a volunteer.

**Result:** The seat shows on their profile as a short line, for example `Chair · SB` or `Secretary · IEEE CS`.

### UC-07 Turn on chapters

**Actor:** SB ExCom  
**Goal:** Choose which society chapters and affinity groups this branch actually runs.

**Preconditions**

- Signed in as SB ExCom or the Student Branch account.
- The IEEE society catalog is already seeded (it is, on first boot).

**Main flow**

1. Open **Chapters**.
2. Select the chapters the branch runs.
3. Save.
4. Appoint each chapter's ExCom (UC-06).

**Result:** Those chapters appear in the branch. Events can be filed under one chapter, under several (a collab), or under none (branch-wide).

### UC-08 Create a team and its members

**Actor:** Whoever manages that scope. Standing teams: SB ExCom or the chapter ExCom. Event teams: the event committee, or the ExCom above the event. Membership of a team: that team's lead, and anyone who manages the team.

**Goal:** Give a piece of work a lead and a roster.

**Preconditions**

- The actor can manage that team or the scope it sits under.

**Main flow**

1. Create the team and name it. Event teams offer quick picks: Program, Publicity, Logistics, Finance, Design, Content, Registration, Industry Relations, Hospitality.
2. Add members.
3. Mark one person as lead.
4. The lead can later add and remove members. Members can work tasks on that team.

**Alternatives**

- **Delete the team.** The actor who manages it deletes it.

**Result:** The team appears under Teams, or under its event. The lead's rank is above a plain member for that team only.

---

## Events and tasks

Event life: **Proposed → Approved → Planning → Scheduled → Completed → Reported**, or **Cancelled** from an open state.

Anyone in the branch may propose. Approving, cancelling, and deleting belong to the ExCom above the event (SB ExCom, or the ExCom of a chapter organising it). The event's own committee does not approve itself.

### UC-09 Propose an event

**Actor:** Volunteer (or any higher seat)  
**Goal:** Put an event in front of the ExCom.

**Preconditions**

- The actor is in the branch.
- If branch billing is turned on, the branch has an active Pilott subscription. The Student Branch account is never blocked by billing.

**Main flow**

1. Open **Events → New**.
2. Enter a title (at least 3 characters) and a type: technical session, workshop, industry visit, competition, webinar, outreach, social, or other.
3. Optionally set chapters (one, several, or none), description, start, end, venue or online, and a budget estimate.
4. Submit.
5. The app saves the event as **Proposed** and makes the submitter the Chair, the first seat on the organizing committee.
6. SB ExCom and the relevant chapter ExCom see a count on **Events**.

**Alternatives**

- **End is before start.** Refused.
- **ExCom proposes and ticks approve now.** The event is created already **Approved**, because that person is allowed to approve it (UC-10).
- **Billing is on and the subscription is missing or revoked.** New events are refused. A canceled subscription still allows events until the period ends.

**Result:** A proposed event exists. It is not yet something volunteers can join.

### UC-10 Approve, move, or cancel an event

**Actor:** SB ExCom, or the ExCom of a chapter organising the event  
**Goal:** Let the event proceed, or stop it.

**Preconditions**

- The actor is ExCom above the event. The event committee cannot do this.

**Main flow**

1. Open the event.
2. Approve it. Status becomes **Approved**.
3. Later, move it along: **Planning**, then **Scheduled**, then **Completed**.
4. Volunteers can join while it is Approved, Planning, or Scheduled (UC-13).

**Alternatives**

- **Cancel.** Status becomes **Cancelled**. It leaves the open list.
- **Delete.** The event and its committee seats are removed. This is for mistakes, not for a finished event. Finished events should be completed and reported.

**Result:** The status is visible on the event. Only open statuses accept new organizing-committee joins.

### UC-11 Plan an event

**Actor:** Event committee (or ExCom above it)  
**Goal:** Staff the event and break the work into teams.

**Preconditions**

- The actor can manage this event: SB ExCom, a chapter ExCom organising it, the event committee, or the event Chair.

**Main flow**

1. Open the event.
2. Appoint the rest of the committee: Vice Chair, Secretary, Treasurer, Committee Member (UC-06).
3. Create the event's teams and leads (UC-08).
4. Add tasks onto those teams (UC-12).
5. Move the status to **Planning**, then **Scheduled** when the date and venue are firm (UC-10 does the status change when the actor is ExCom; the committee edits the event details).

**Result:** The event has a committee, teams, and a board. Volunteers can see it and ask to join while it is still open.

### UC-12 Work a task

**Actor:** Team member or anyone above them who can edit that task  
**Goal:** Move a piece of work from to do, to doing, to done.

**Preconditions**

- Adding tasks needs a real seat: team member or above. A bare volunteer cannot add tasks.
- Editing a task is allowed for SB ExCom, the person who created it, the assignee, the team lead, the event committee, or the event Chair.

**Main flow**

1. Open **Tasks**, or the event's board.
2. Create a task with a title, priority (low, normal, high), and an optional assignee and team.
3. Drag it between **To do**, **Doing**, and **Done**.

**Alternatives**

- **Edit or delete.** Allowed for the same people who may edit it.
- **Volunteer with no team seat.** They can look at the board. They cannot add tasks.

**Result:** The board shows the task in its column. The change is recorded on the activity log.

### UC-13 Join an organizing committee

**Actor:** Volunteer  
**Goal:** Take a seat on an event that is still open, within the two-committee limit.

**Preconditions**

- The event is Approved, Planning, or Scheduled.
- The volunteer is on fewer than two active organizing committees. The cap is two at a time.

**Main flow**

1. Open **Project registry**.
2. Ask to join an open event and name a role (OC Member, Coordinator, Designer, Photographer, Registration desk, Usher, Compere, or any other short text).
3. The request waits as **Asked to join**.
4. The event committee accepts or declines (UC-14).
5. On accept, the seat becomes **Registered**.

**Alternatives**

- **Already on two open committees.** The ask is refused until one of those events is completed, reported, or cancelled, or they withdraw.
- **Withdraw.** The volunteer leaves the committee before the event is over.
- **Invited instead.** The committee invites them (UC-14). The invite shows as **Invited** until they respond.

**Result:** A registered volunteer appears on that event. The seat counts toward the two-committee cap while the event is still open.

### UC-14 Invite or review a volunteer

**Actor:** Event committee  
**Goal:** Choose who is actually on the organizing committee.

**Preconditions**

- The actor can manage the event.

**Main flow**

1. Open the event's volunteers.
2. Invite a member, or open a pending ask.
3. Accept the ask, or decline it.
4. Remove someone who should not stay.

**Result:** Registry badges clear for the people involved. Accepted volunteers can later write feedback once the event is over.

### UC-15 Write post-event feedback

**Actor:** Volunteer who was on that event  
**Goal:** Record what they did, so hours can be verified.

**Preconditions**

- The event is **Completed** or **Reported**.
- The volunteer was on it.

**Main flow**

1. Open **My volunteering**. Events waiting for feedback are badged.
2. Open the event's feedback.
3. Enter hours, what they did, skill tags, and how ready they feel to lead next (not ready, ready to lead a team, or ready to chair an event).
4. Submit.

**Result:** Feedback sits on their record as unverified. It does not count as verified hours on a service letter until UC-16.

### UC-16 Verify volunteer hours

**Actor:** Event committee, or ExCom who can manage the event  
**Goal:** Confirm the hours so they count.

**Preconditions**

- Feedback has been submitted for that person on that event.

**Main flow**

1. Open the event's volunteer feedback.
2. Confirm the hours and optionally leave a short comment.
3. Submit verification.

**Result:** Those hours show as verified on the volunteer's record and can be printed on a service letter. The activity log names the person, the event, and the hours.

### UC-17 File the Section report

**Actor:** Event committee  
**Goal:** Close the event with the report the Section expects.

**Preconditions**

- The actor can manage the event.
- The event has been held. Status is **Completed**, or the committee is ready to mark it reported.

**Main flow**

1. Open the event.
2. Write the post-event report.
3. Submit.
4. Status becomes **Reported**.

**Result:** The event is closed. It stays on volunteer records as past experience. It no longer accepts new committee joins.

---

## Record, letters, awards

### UC-18 Request a service letter

**Actor:** Volunteer  
**Goal:** Ask the branch for one letter covering finished events, far enough ahead that the ExCom can prepare it.

**Preconditions**

- The volunteer is in the branch and is not the Student Branch account.
- They have at least one finished event on their record (Completed or Reported).
- They have not already asked for a letter this calendar year.
- The date they need it by is at least 30 days from today.

**Main flow**

1. Open **Service letter**.
2. Pick the finished events to include. An event still in planning cannot be selected. An event they were not on cannot be selected.
3. Set the needed-by date and an optional note.
4. Submit.

**Result:** A request is queued as **Pending**. The app estimates delivery about 14 days from the request. SB ExCom sees it under **Letter requests**.

**Alternatives**

- **Needed-by is inside 30 days.** Refused. They pick a later date.
- **Second request in the same year.** Refused.
- **No finished events.** There is nothing to put on the letter.

### UC-19 Issue or reject a service letter

**Actor:** SB ExCom  
**Goal:** Move a request through the queue and hand the volunteer a PDF, or tell them why not.

**Preconditions**

- A request exists. Only SB ExCom handles the queue. Chapter ExCom does not.

**Main flow**

1. Open **Letter requests**. The queue marks each open request as on track, due soon (within two days of the estimate), or overdue.
2. Move it **Pending → In progress → Ready to collect → Delivered**.
3. The volunteer downloads the PDF. Verified hours and any ExCom comment on those events are what the letter counts. Unverified feedback is listed without hours.

**Alternatives**

- **Reject.** The actor must write why. The volunteer sees that note. Status becomes **Rejected**.

**Result:** The request is closed (delivered or rejected). One letter per volunteer per year still holds.

### UC-20 Give an award

**Actor:** SB ExCom  
**Goal:** Record Volunteer of the Month, or a yearly award, on a member's profile.

**Preconditions**

- The actor is SB ExCom.

**Main flow**

1. Open **Awards**.
2. Pick the person, name the award, and write what it is for (at least a short sentence).
3. Set the month and year, or the year alone for a yearly award.
4. Save.

**Alternatives**

- **Remove an award.** SB ExCom deletes it. The profile drops that line.

**Result:** The award shows on **Awards** and on that person's record.

### UC-21 Subscribe the branch

**Actor:** SB ExCom  
**Goal:** Keep the branch able to propose events when Pilott billing is turned on.

**Preconditions**

- `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, and `POLAR_PRODUCT_ID` are set. If they are empty, every branch can propose events and this use case does not apply.
- IEEE dues are separate. Paid or unpaid on the roster is not the subscription.

**Main flow**

1. Open **Settings**.
2. Start checkout for the Pilott product.
3. Polar confirms the webhook.
4. The branch can propose events. The Student Branch account can always propose, even if a subscription lapses.

**Alternatives**

- **Cancel.** Access remains until the period ends.
- **Revoke.** New events close immediately.
- **Open the billing portal.** The ExCom manages the existing subscription there.

**Result:** Settings shows the subscription state the webhook last reported.

---

## What each actor is refused

| Action | Who is refused |
|---|---|
| Admin console, roster import, deleting accounts, registering branches | Everyone except the Student Branch account |
| Letter queue, awards, branch settings, appointing SB officers | Everyone below SB ExCom |
| Approving, cancelling, or deleting an event | The event's own committee, team leads, and volunteers |
| Adding tasks | A volunteer with no team, event, chapter, or branch seat |
| Joining a third open organizing committee | Anyone already on two |
| Linking a member number that belongs to another email | Anyone |
| A second service letter in the same year, or one needed inside 30 days | The volunteer asking |

import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// ---------- Enums ----------
// The hierarchy: the Student Branch account (owner) → SB ExCom → chapters, each with its own ExCom
// → events, each with an organizing committee (Chair, Vice Chair, …) and teams with leads and members.
// "excom" is the committee role at branch, chapter and event scope; the position is in position_title.
export const roleEnum = pgEnum("role", ["owner", "excom", "lead", "member", "volunteer"]);
export const scopeTypeEnum = pgEnum("scope_type", ["platform", "branch", "chapter", "event", "team"]);
export const membershipStatusEnum = pgEnum("membership_status", ["active", "arrears", "inactive", "unknown"]);
export const chapterKindEnum = pgEnum("chapter_kind", ["society", "affinity", "sight", "council"]);
export const teamKindEnum = pgEnum("team_kind", ["standing", "event"]);
export const eventTypeEnum = pgEnum("event_type", [
  "technical_session",
  "workshop",
  "industry_visit",
  "competition",
  "webinar",
  "outreach",
  "social",
  "other",
]);
export const eventStatusEnum = pgEnum("event_status", [
  "proposed",
  "approved",
  "planning",
  "scheduled",
  "completed",
  "reported",
  "cancelled",
]);
export const taskStatusEnum = pgEnum("task_status", ["todo", "in_progress", "done"]);
export const taskPriorityEnum = pgEnum("task_priority", ["low", "medium", "high"]);
export const importStatusEnum = pgEnum("import_status", ["pending", "completed", "failed"]);
// A volunteer's seat on an event's organizing committee, when it came through the project registry:
// "invited" by the organisers (the volunteer confirms), "requested" by the volunteer (the organisers
// confirm), "registered" once both agree. Backing out deletes the row.
export const ocStatusEnum = pgEnum("oc_status", ["invited", "requested", "registered"]);
export const feedbackStatusEnum = pgEnum("feedback_status", ["submitted", "verified"]);
export const leadershipPollEnum = pgEnum("leadership_poll", ["not_ready", "team_lead", "event_chair"]);
export const serviceLetterStatusEnum = pgEnum("service_letter_status", ["pending", "in_progress", "ready", "delivered", "rejected"]);
export const nominationStatusEnum = pgEnum("nomination_status", ["open", "awarded", "declined"]);

/** A job on an event that still needs people: "Registration desk", 3 people. */
export type RoleNeeded = { role: string; slots: number };

export type Role = (typeof roleEnum.enumValues)[number];
export type ScopeType = (typeof scopeTypeEnum.enumValues)[number];
export type MembershipStatus = (typeof membershipStatusEnum.enumValues)[number];
export type ChapterKind = (typeof chapterKindEnum.enumValues)[number];
export type EventType = (typeof eventTypeEnum.enumValues)[number];
export type EventStatus = (typeof eventStatusEnum.enumValues)[number];
export type TaskStatus = (typeof taskStatusEnum.enumValues)[number];
export type TaskPriority = (typeof taskPriorityEnum.enumValues)[number];
export type OcStatus = (typeof ocStatusEnum.enumValues)[number];
export type FeedbackStatus = (typeof feedbackStatusEnum.enumValues)[number];
export type LeadershipPoll = (typeof leadershipPollEnum.enumValues)[number];
export type ServiceLetterStatus = (typeof serviceLetterStatusEnum.enumValues)[number];

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

// ---------- Tenants ----------
export const studentBranches = pgTable("student_branches", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  university: text("university"),
  ieeeCode: text("ieee_code"),
  // Comma-separated aliases matched against the roster's student-branch / school columns.
  registryMatch: text("registry_match"),
  section: text("section").notNull().default("Sri Lanka"),
  logoUrl: text("logo_url"),
  websiteUrl: text("website_url"),
  description: text("description"),
  // Volunteer hours a person aims for in a year. Standing (Active, Gold, Premier) is measured against it.
  hoursGoal: integer("hours_goal").notNull().default(50),
  // How many events a volunteer may be on at once. 0 means no limit. Organisers can always add someone.
  maxActiveEvents: integer("max_active_events").notNull().default(2),
  // The month the branch's year starts in, 1-12. July: "2026/27" runs from 1 July 2026 to 30 June 2027.
  yearStartMonth: integer("year_start_month").notNull().default(7),
  ...timestamps,
});

// ---------- IEEE roster ----------
export const memberImports = pgTable("member_imports", {
  id: uuid("id").primaryKey().defaultRandom(),
  uploadedById: uuid("uploaded_by_id"),
  // Rows that cannot be matched by code/name are attached to this branch (e.g. a branch-specific SAMIEEE export).
  branchId: uuid("branch_id").references(() => studentBranches.id, { onDelete: "set null" }),
  fileName: text("file_name").notNull(),
  status: importStatusEnum("status").notNull().default("pending"),
  rawCsv: text("raw_csv"),
  headers: jsonb("headers").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  columnMapping: jsonb("column_mapping").$type<Record<string, string | null>>().notNull().default(sql`'{}'::jsonb`),
  totalRows: integer("total_rows").notNull().default(0),
  inserted: integer("inserted").notNull().default(0),
  updated: integer("updated").notNull().default(0),
  skipped: integer("skipped").notNull().default(0),
  linkedAccounts: integer("linked_accounts").notNull().default(0),
  errors: jsonb("errors").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  ...timestamps,
});

export const ieeeMembers = pgTable(
  "ieee_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    memberNumber: text("member_number").notNull(),
    email: text("email"),
    firstName: text("first_name"),
    lastName: text("last_name"),
    grade: text("grade"),
    status: membershipStatusEnum("status").notNull().default("unknown"),
    statusRaw: text("status_raw"),
    paidThrough: text("paid_through"),
    region: text("region"),
    section: text("section"),
    studentBranchName: text("student_branch_name"),
    studentBranchCode: text("student_branch_code"),
    university: text("university"),
    program: text("program"),
    degree: text("degree"),
    graduationDate: text("graduation_date"),
    fieldOfStudy: text("field_of_study"),
    studentType: text("student_type"),
    societies: text("societies"),
    raw: jsonb("raw").$type<Record<string, string>>(),
    branchId: uuid("branch_id").references(() => studentBranches.id, { onDelete: "set null" }),
    firstImportId: uuid("first_import_id").references(() => memberImports.id, { onDelete: "set null" }),
    lastImportId: uuid("last_import_id").references(() => memberImports.id, { onDelete: "set null" }),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("ieee_members_member_number_idx").on(t.memberNumber),
    index("ieee_members_email_idx").on(t.email),
    index("ieee_members_branch_idx").on(t.branchId),
  ],
);

// ---------- Accounts ----------
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    // Null once Clerk owns this person's password. Local password login stays for rows that still have a hash.
    clerkUserId: text("clerk_user_id"),
    // Their Google account's own id, once they have signed in with Google (without Clerk).
    googleId: text("google_id"),
    // This person's id in the Amplify login service, once it holds their password.
    authUserId: text("auth_user_id"),
    passwordHash: text("password_hash"),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    // Public @handle shown on the profile.
    handle: text("handle"),
    avatarUrl: text("avatar_url"),
    headline: text("headline"),
    bio: text("bio"),
    phone: text("phone"),
    university: text("university"),
    degreeProgram: text("degree_program"),
    graduationYear: integer("graduation_year"),
    linkedinUrl: text("linkedin_url"),
    githubUrl: text("github_url"),
    websiteUrl: text("website_url"),
    twitterUrl: text("twitter_url"),
    instagramUrl: text("instagram_url"),
    ieeeMemberNumber: text("ieee_member_number"),
    ieeeMemberId: uuid("ieee_member_id").references(() => ieeeMembers.id, { onDelete: "set null" }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    // Copy of the linked roster row's status so lists can show paid/unpaid without a join.
    memberStatus: membershipStatusEnum("member_status").notNull().default("unknown"),
    // Set once the person has typed the code we emailed them. Until then the account can only
    // reach /verify-email, and it is never matched to the IEEE roster.
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    // Set once the person has seen the welcome / profile step after signing up.
    onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
    isOwner: boolean("is_owner").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("users_email_idx").on(t.email),
    uniqueIndex("users_handle_idx").on(t.handle),
    uniqueIndex("users_clerk_user_idx").on(t.clerkUserId),
    uniqueIndex("users_auth_user_idx").on(t.authUserId),
    uniqueIndex("users_google_idx").on(t.googleId),
    index("users_member_number_idx").on(t.ieeeMemberNumber),
  ],
);

// Profile photos live in their own table so the image bytes never ride along with user queries.
export const userAvatars = pgTable("user_avatars", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  contentType: text("content_type").notNull(),
  // Base64 of a small (<= 320px) square image; resized in the browser before upload.
  data: text("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// One pending email-confirmation code per account. Only a hash of the code is stored.
export const emailCodes = pgTable("email_codes", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  // The address the code was sent to; a code only confirms that exact address.
  email: text("email").notNull(),
  codeHash: text("code_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  // Wrong guesses against this code; it is dead after a handful.
  attempts: integer("attempts").notNull().default(0),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  // Sends in the current hour, for the resend limit.
  sendsThisHour: integer("sends_this_hour").notNull().default(1),
  hourStartedAt: timestamp("hour_started_at", { withTimezone: true }).notNull().defaultNow(),
});

// Wrong passwords per address, so nobody can sit and guess one. The key is a hash, never the address.
export const signInAttempts = pgTable("sign_in_attempts", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(1),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
});

// Which address a "choose your password" email went to. The link carries this id, so the page it
// opens knows whose password it is setting without asking, or trusting, whoever opened it.
export const passwordLinks = pgTable(
  "password_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("password_links_email_idx").on(t.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("sessions_token_hash_idx").on(t.tokenHash), index("sessions_user_idx").on(t.userId)],
);

// ---------- Chapters ----------
export const chapterCatalog = pgTable("chapter_catalog", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  kind: chapterKindEnum("kind").notNull().default("society"),
  commonInLk: boolean("common_in_lk").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(100),
  description: text("description"),
});

export const chapters = pgTable(
  "chapters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => studentBranches.id, { onDelete: "cascade" }),
    catalogId: uuid("catalog_id")
      .notNull()
      .references(() => chapterCatalog.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("chapters_branch_catalog_idx").on(t.branchId, t.catalogId),
    uniqueIndex("chapters_branch_slug_idx").on(t.branchId, t.slug),
  ],
);

// ---------- Events (defined before teams: an OC team points at its event) ----------
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => studentBranches.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    type: eventTypeEnum("type").notNull().default("technical_session"),
    status: eventStatusEnum("status").notNull().default("proposed"),
    description: text("description"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    venue: text("venue"),
    isOnline: boolean("is_online").notNull().default(false),
    budgetEstimate: numeric("budget_estimate", { precision: 12, scale: 2 }),
    budgetActual: numeric("budget_actual", { precision: 12, scale: 2 }),
    // The event Chair. Mirrors the "Chair" row of the event's committee in role_assignments.
    leadUserId: uuid("lead_user_id").references(() => users.id, { onDelete: "set null" }),
    // Who chaired it, by name only: people without an account, or not linked to one. Gives nobody any permission.
    chairNames: text("chair_names").array().notNull().default(sql`'{}'::text[]`),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    attendeeCount: integer("attendee_count"),
    guestCount: integer("guest_count"),
    reportNotes: text("report_notes"),
    reportSubmittedAt: timestamp("report_submitted_at", { withTimezone: true }),
    // What volunteers see when deciding to join: the jobs still open, until when, and roughly how much time.
    rolesNeeded: jsonb("roles_needed").$type<RoleNeeded[]>().notNull().default(sql`'[]'::jsonb`),
    joinBy: date("join_by"),
    estimatedHours: integer("estimated_hours"),
    // A link to the photos (Drive, Google Photos, Facebook album).
    albumUrl: text("album_url"),
    // Close-out: the boxes ticked by hand (see CLOSEOUT_ITEMS), and when the event was closed.
    // Closing locks its volunteers and their hours; the SB ExCom can open it again.
    closeout: jsonb("closeout").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closedById: uuid("closed_by_id").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("events_branch_idx").on(t.branchId), index("events_status_idx").on(t.branchId, t.status)],
);

// Every chapter that organises an event. A collab has several rows, a branch-wide event has none.
// events.chapter_id is the first of them, kept so lists and event teams have one chapter to hang off.
export const eventChapters = pgTable(
  "event_chapters",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.chapterId] }), index("event_chapters_chapter_idx").on(t.chapterId)],
);

// ---------- Teams ----------
export const teams = pgTable(
  "teams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => studentBranches.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
    eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
    kind: teamKindEnum("kind").notNull().default("standing"),
    name: text("name").notNull(),
    description: text("description"),
    color: text("color").notNull().default("sky"),
    ...timestamps,
  },
  (t) => [index("teams_branch_idx").on(t.branchId), index("teams_event_idx").on(t.eventId)],
);

// ---------- Roles ----------
// One row per (user, scope). Branch-level rows carry scope_id = branch id.
// Chapter/event/team rows also carry branch_id so a branch's people can be listed in one query.
// Committee seats (role "excom") carry the position in position_title and an optional term.
export const roleAssignments = pgTable(
  "role_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scopeType: scopeTypeEnum("scope_type").notNull(),
    scopeId: uuid("scope_id"),
    branchId: uuid("branch_id").references(() => studentBranches.id, { onDelete: "cascade" }),
    role: roleEnum("role").notNull(),
    positionTitle: text("position_title"),
    termStart: date("term_start"),
    termEnd: date("term_end"),
    assignedById: uuid("assigned_by_id").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("role_assignments_user_scope_idx").on(t.userId, t.scopeType, t.scopeId),
    index("role_assignments_branch_idx").on(t.branchId),
    index("role_assignments_scope_idx").on(t.scopeType, t.scopeId),
  ],
);

// ---------- Tasks (backlog + board) ----------
export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => studentBranches.id, { onDelete: "cascade" }),
    eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").references(() => teams.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description"),
    status: taskStatusEnum("status").notNull().default("todo"),
    priority: taskPriorityEnum("priority").notNull().default("medium"),
    assigneeUserId: uuid("assignee_user_id").references(() => users.id, { onDelete: "set null" }),
    dueDate: date("due_date"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("tasks_branch_status_idx").on(t.branchId, t.status),
    index("tasks_event_idx").on(t.eventId),
    index("tasks_assignee_idx").on(t.assigneeUserId),
  ],
);

// ---------- Volunteering ----------
// A person's volunteering record is read from what already exists (event committee seats and
// event teams in role_assignments) plus the seats below, which come through the project registry.
export const eventVolunteers = pgTable(
  "event_volunteers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => studentBranches.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // What they do on the OC, in the organisers' words: "OC Member", "Photographer", "Usher".
    role: text("role").notNull().default("OC Member"),
    status: ocStatusEnum("status").notNull().default("invited"),
    // The volunteer's line when asking to join ("I can help with design").
    note: text("note"),
    invitedById: uuid("invited_by_id").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("event_volunteers_event_user_idx").on(t.eventId, t.userId),
    index("event_volunteers_user_idx").on(t.userId),
    index("event_volunteers_branch_status_idx").on(t.branchId, t.status),
  ],
);

// What a volunteer writes after an event is over, and the ExCom's word on it. One per person per event.
export const volunteerFeedback = pgTable(
  "volunteer_feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => studentBranches.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: feedbackStatusEnum("status").notNull().default("submitted"),
    impactStatement: text("impact_statement").notNull(),
    skills: jsonb("skills").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    // Self-reported, then confirmed (or corrected) when the feedback is verified.
    hours: integer("hours").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    // Shown on the volunteer's record once verified.
    excomComment: text("excom_comment"),
    verifiedById: uuid("verified_by_id").references(() => users.id, { onDelete: "set null" }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    // Private to the ExCom: never selected for the volunteer's own pages.
    performanceRating: integer("performance_rating"),
    leadershipPoll: leadershipPollEnum("leadership_poll"),
    ...timestamps,
  },
  (t) => [uniqueIndex("volunteer_feedback_event_user_idx").on(t.eventId, t.userId), index("volunteer_feedback_user_idx").on(t.userId)],
);

// Who worked on which event before Pilott, from the form the branch's volunteers filled in. Most of them
// have no account yet, so it waits here until its owner signs up (see lib/past-volunteering.ts).
export const pastVolunteers = pgTable(
  "past_volunteers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => studentBranches.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    // What they typed, tidied up. These are matched against an account; none of it is proof by itself.
    emails: text("emails").array().notNull().default(sql`'{}'::text[]`),
    studentIds: text("student_ids").array().notNull().default(sql`'{}'::text[]`),
    memberNumbers: text("member_numbers").array().notNull().default(sql`'{}'::text[]`),
    phone: text("phone"),
    faculty: text("faculty"),
    // Null until the owner signs up. Deleting the account deletes this too.
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("past_volunteers_branch_idx").on(t.branchId), index("past_volunteers_user_idx").on(t.userId)],
);

export const pastVolunteerSeats = pgTable(
  "past_volunteer_seats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    volunteerId: uuid("volunteer_id")
      .notNull()
      .references(() => pastVolunteers.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    // In plain words, like event_volunteers.role. Never a role that gives permissions.
    role: text("role").notNull(),
  },
  (t) => [uniqueIndex("past_volunteer_seats_once_idx").on(t.volunteerId, t.eventId), index("past_volunteer_seats_event_idx").on(t.eventId)],
);

export const serviceLetterRequests = pgTable(
  "service_letter_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => studentBranches.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // One appreciation letter per event. Null only on older yearly requests.
    eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    status: serviceLetterStatusEnum("status").notNull().default("pending"),
    neededBy: date("needed_by").notNull(),
    estimatedDelivery: date("estimated_delivery").notNull(),
    // The events this letter covers: one, or several when event_id is null.
    eventIds: jsonb("event_ids").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    // What the volunteer needs it for (see LETTER_PURPOSES).
    purpose: text("purpose"),
    note: text("note"),
    // Internal note from the ExCom; the volunteer only sees it when the request is rejected.
    adminNote: text("admin_note"),
    processedById: uuid("processed_by_id").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [uniqueIndex("service_letters_user_event_idx").on(t.branchId, t.userId, t.eventId), index("service_letters_branch_status_idx").on(t.branchId, t.status)],
);

export const awards = pgTable(
  "awards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => studentBranches.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("Volunteer of the Month"),
    caption: text("caption").notNull(),
    // 1-12, or null for a yearly award.
    periodMonth: integer("period_month"),
    periodYear: integer("period_year").notNull(),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("awards_branch_idx").on(t.branchId, t.periodYear), index("awards_user_idx").on(t.userId)],
);

// Someone in the branch putting a name forward for one of the yearly awards (see AWARD_CATEGORIES).
export const awardNominations = pgTable(
  "award_nominations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => studentBranches.id, { onDelete: "cascade" }),
    category: text("category").notNull(),
    // The calendar year the branch's year starts in: 2026 for 2026/27.
    year: integer("year").notNull(),
    nomineeId: uuid("nominee_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    nominatedById: uuid("nominated_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    status: nominationStatusEnum("status").notNull().default("open"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("award_nominations_once_idx").on(t.branchId, t.category, t.year, t.nomineeId, t.nominatedById),
    index("award_nominations_branch_idx").on(t.branchId, t.year, t.status),
  ],
);

// Seats someone has left (SB ExCom, chapter ExCom, team lead), so their record keeps the years they served.
export const pastPositions = pgTable(
  "past_positions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => studentBranches.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: scopeTypeEnum("kind").notNull(),
    title: text("title").notNull(),
    // The chapter's or team's name when they left, kept as text so it survives a rename or a deletion.
    place: text("place").notNull(),
    startedOn: date("started_on"),
    endedOn: date("ended_on").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("past_positions_user_idx").on(t.userId, t.branchId)],
);

// ---------- Notifications ----------
// A banner at the top of everyone's Home: a call for volunteers for one event, or a notice.
export const banners = pgTable(
  "banners",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => studentBranches.id, { onDelete: "cascade" }),
    // The event it calls people to. It goes away with the event.
    eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body"),
    // The last day it shows.
    showUntil: date("show_until").notNull(),
    // The poster, as base64. Made smaller in the browser before it is sent.
    imageType: text("image_type"),
    imageData: text("image_data"),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("banners_branch_idx").on(t.branchId, t.showUntil)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => studentBranches.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    // Where it leads, inside the branch: "/events/<id>". The branch's own address is added when shown.
    path: text("path").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

// ---------- Activity ----------
export const activityLog = pgTable(
  "activity_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id").references(() => studentBranches.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type"),
    entityId: uuid("entity_id"),
    summary: text("summary").notNull(),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("activity_branch_idx").on(t.branchId, t.createdAt)],
);

// One annual Pilott subscription per student branch. IEEE dues (member_status) are a different thing.
export const branchSubscriptions = pgTable(
  "branch_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .unique()
      .references(() => studentBranches.id, { onDelete: "restrict" }),
    polarCustomerId: text("polar_customer_id"),
    polarSubscriptionId: text("polar_subscription_id"),
    polarProductId: text("polar_product_id"),
    // Polar's status, plus "none" before the first checkout and "revoked" when access ends immediately.
    status: text("status").notNull().default("none"),
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true }),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    canceledAt: timestamp("canceled_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    billingEmail: text("billing_email"),
    billedByUserId: uuid("billed_by_user_id").references(() => users.id, { onDelete: "set null" }),
    polarModifiedAt: timestamp("polar_modified_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("branch_subscriptions_customer_idx").on(t.polarCustomerId),
    uniqueIndex("branch_subscriptions_subscription_idx").on(t.polarSubscriptionId),
  ],
);

// Webhook deliveries. The unique event id makes a Polar retry a no-op.
export const billingEvents = pgTable(
  "billing_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: text("event_id").notNull(),
    type: text("type").notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("billing_events_event_idx").on(t.eventId)],
);

// ---------- Row types ----------
export type StudentBranch = typeof studentBranches.$inferSelect;
export type MemberImport = typeof memberImports.$inferSelect;
export type IeeeMember = typeof ieeeMembers.$inferSelect;
export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type ChapterCatalogEntry = typeof chapterCatalog.$inferSelect;
export type Chapter = typeof chapters.$inferSelect;
export type Event = typeof events.$inferSelect;
export type Team = typeof teams.$inferSelect;
export type RoleAssignment = typeof roleAssignments.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type Activity = typeof activityLog.$inferSelect;
export type EventVolunteer = typeof eventVolunteers.$inferSelect;
export type VolunteerFeedback = typeof volunteerFeedback.$inferSelect;
export type PastVolunteer = typeof pastVolunteers.$inferSelect;
export type ServiceLetterRequest = typeof serviceLetterRequests.$inferSelect;
export type Award = typeof awards.$inferSelect;
export type AwardNomination = typeof awardNominations.$inferSelect;
export type NominationStatus = (typeof nominationStatusEnum.enumValues)[number];
export type PastPosition = typeof pastPositions.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type BranchSubscription = typeof branchSubscriptions.$inferSelect;
export type BillingEvent = typeof billingEvents.$inferSelect;

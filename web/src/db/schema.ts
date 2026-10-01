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

export type Role = (typeof roleEnum.enumValues)[number];
export type ScopeType = (typeof scopeTypeEnum.enumValues)[number];
export type MembershipStatus = (typeof membershipStatusEnum.enumValues)[number];
export type ChapterKind = (typeof chapterKindEnum.enumValues)[number];
export type EventType = (typeof eventTypeEnum.enumValues)[number];
export type EventStatus = (typeof eventStatusEnum.enumValues)[number];
export type TaskStatus = (typeof taskStatusEnum.enumValues)[number];
export type TaskPriority = (typeof taskPriorityEnum.enumValues)[number];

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
    passwordHash: text("password_hash").notNull(),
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
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    attendeeCount: integer("attendee_count"),
    guestCount: integer("guest_count"),
    reportNotes: text("report_notes"),
    reportSubmittedAt: timestamp("report_submitted_at", { withTimezone: true }),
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

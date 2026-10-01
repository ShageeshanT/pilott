import fs from "node:fs/promises";
import path from "node:path";
import { and, count, eq, inArray } from "drizzle-orm";
import type { Db } from "../client";
import { awards, chapterCatalog, chapters, eventChapters, events, eventVolunteers, ieeeMembers, roleAssignments, studentBranches, tasks, teams, users, volunteerFeedback, type User } from "../schema";
import { chapterDisplayName } from "./catalog";
import { parseCsv, type ColumnMapping } from "@/lib/csv";
import { suggestHandle } from "@/lib/handle";
import { hashPassword } from "@/lib/password";
import { applyRosterToUser, importRoster } from "@/lib/roster";
import { slugify } from "@/lib/utils";

export const SLIIT = {
  slug: "sliit",
  name: "IEEE Student Branch of SLIIT",
  university: "Sri Lanka Institute of Information Technology",
  registryMatch: "Sri Lanka Institute of Information Technology, SLIIT",
  websiteUrl: "https://ieee.sliit.lk",
  description: "The IEEE Student Branch of the Sri Lanka Institute of Information Technology, Malabe.",
};

/** The one branch this deployment serves. Created once; later edits in Settings are kept. */
export async function ensureSliitBranch(db: Db) {
  const [existing] = await db.select().from(studentBranches).where(eq(studentBranches.slug, SLIIT.slug)).limit(1);
  if (existing) return existing;
  const [branch] = await db.insert(studentBranches).values(SLIIT).returning();
  console.log("[pilott] created branch /b/sliit");
  return branch;
}

const ROSTER_MAPPING: ColumnMapping = {
  memberNumber: "Member/Customer Number",
  firstName: "First Name",
  lastName: "Last Name",
  email: "Email Address",
  grade: "Grade",
  status: "IEEE Status",
  paidThrough: "Renew Year",
  region: "School Region",
  section: "School Section",
  university: "School Name",
  fieldOfStudy: "Field of Study",
  program: "Program",
  degree: "Degree",
  graduationDate: "Proposed Graduation Date",
  studentType: "Student Type",
  societies: "Societies",
};

/** Load data/sliit-roster.csv into the registry the first time the app boots with an empty roster. */
export async function seedSliitRoster(db: Db, branchId: string) {
  const [{ n }] = await db.select({ n: count() }).from(ieeeMembers);
  if (n > 0) return 0;
  const file = path.join(process.cwd(), "data", "sliit-roster.csv");
  let text: string;
  try {
    text = await fs.readFile(file, "utf8");
  } catch {
    console.warn("[pilott] no data/sliit-roster.csv found; roster left empty");
    return 0;
  }
  const { rows } = parseCsv(text);
  const result = await importRoster(db, rows, ROSTER_MAPPING, { branchId, keepRaw: false });
  console.log(`[pilott] roster seeded: ${result.inserted} members (${result.skipped} skipped)`);
  return result.inserted;
}

/** Link an account to the roster by email alone (used for the seeded branch account). */
export async function linkByEmail(db: Db, user: User) {
  if (user.ieeeMemberId) return;
  const [m] = await db.select().from(ieeeMembers).where(eq(ieeeMembers.email, user.email.toLowerCase())).limit(1);
  if (m) await applyRosterToUser(db, user.id, m);
}

type Seed = typeof roleAssignments.$inferInsert;

/**
 * Optional sample content so the workspace is not empty on first login, laid out the way a real
 * branch is: an SB ExCom seat, chapter ExCom seats, standing teams, and events that each have an
 * organizing committee (Chair, Vice Chair) plus teams with leads and members. Runs once.
 */
export async function seedSliitSamples(db: Db, branch: { id: string; university: string | null }, sbAccount: User) {
  const [{ n: teamCount }] = await db.select({ n: count() }).from(teams).where(eq(teams.branchId, branch.id));
  if (teamCount > 0) return;

  // Chapters common at SLIIT (from the society memberships in the roster).
  const catalog = await db.select().from(chapterCatalog).where(inArray(chapterCatalog.code, ["WIE", "CS", "RAS", "IAS", "ComSoc"]));
  const existingChapters = await db.select().from(chapters).where(eq(chapters.branchId, branch.id));
  const have = new Set(existingChapters.map((c) => c.catalogId));
  const missing = catalog.filter((c) => !have.has(c.id));
  if (missing.length) {
    await db.insert(chapters).values(missing.map((c) => ({ branchId: branch.id, catalogId: c.id, name: chapterDisplayName(c, branch.university), slug: slugify(c.code) })));
  }
  const chapterRows = await db.select().from(chapters).where(eq(chapters.branchId, branch.id));
  const byCode = (code: string) => chapterRows.find((ch) => ch.catalogId === catalog.find((c) => c.code === code)?.id);

  // Demo volunteers (not real people; safe to delete from People).
  const password = await hashPassword("Pilott@2026");
  const demo = [
    { email: "kavindu@demo.pilott.local", firstName: "Kavindu", lastName: "Perera", headline: "CS chapter Secretary · Software Engineering 2027", degreeProgram: "Software Engineering", graduationYear: 2027, verified: true },
    { email: "sachini@demo.pilott.local", firstName: "Sachini", lastName: "Fernando", headline: "SB Secretary · WIE Chair · Information Technology 2026", degreeProgram: "Information Technology", graduationYear: 2026, verified: true },
    { email: "ravindu@demo.pilott.local", firstName: "Ravindu", lastName: "Silva", headline: "RAS Vice Chair · Computer Systems Engineering 2028", degreeProgram: "Computer Systems Engineering", graduationYear: 2028, verified: false },
    { email: "dilini@demo.pilott.local", firstName: "Dilini", lastName: "Jayasuriya", headline: "Volunteer · Data Science 2028", degreeProgram: "Data Science", graduationYear: 2028, verified: false },
  ];
  const created: User[] = [];
  for (const d of demo) {
    const [u] = await db
      .insert(users)
      .values({
        email: d.email,
        passwordHash: password,
        firstName: d.firstName,
        lastName: d.lastName,
        handle: await suggestHandle(db, d.firstName, d.lastName),
        headline: d.headline,
        bio: "Sample account seeded by Pilott so the workspace is not empty. Safe to remove.",
        university: branch.university,
        degreeProgram: d.degreeProgram,
        graduationYear: d.graduationYear,
        verifiedAt: d.verified ? new Date() : null,
        memberStatus: d.verified ? "active" : "unknown",
        emailVerifiedAt: new Date(),
        onboardedAt: new Date(),
      })
      .onConflictDoNothing()
      .returning();
    if (u) created.push(u);
  }
  const [kavindu, sachini, ravindu, dilini] = created;
  if (!kavindu || !sachini || !ravindu || !dilini) return;

  const b = branch.id;
  const wie = byCode("WIE");
  const cs = byCode("CS");
  const ras = byCode("RAS");

  // Standing teams under the SB ExCom.
  const [program, publicity, finance] = await db
    .insert(teams)
    .values([
      { branchId: b, name: "Program Team", description: "Plans the yearly calendar and runs sessions.", color: "indigo" },
      { branchId: b, name: "Publicity Team", description: "Posters, socials and the newsletter.", color: "orange" },
      { branchId: b, name: "Finance Team", description: "Budgets, sponsors and reimbursements.", color: "mint" },
    ])
    .returning();

  const seats: Seed[] = [
    // Everyone is in the branch; Sachini also sits on the SB ExCom.
    { userId: kavindu.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    { userId: sachini.id, scopeType: "branch", scopeId: b, branchId: b, role: "excom", positionTitle: "Secretary", termStart: "2026-01-01", termEnd: "2026-12-31" },
    { userId: ravindu.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    { userId: dilini.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    // Standing teams.
    { userId: kavindu.id, scopeType: "team", scopeId: program.id, branchId: b, role: "lead" },
    { userId: dilini.id, scopeType: "team", scopeId: program.id, branchId: b, role: "member" },
    { userId: ravindu.id, scopeType: "team", scopeId: publicity.id, branchId: b, role: "lead" },
    { userId: sachini.id, scopeType: "team", scopeId: finance.id, branchId: b, role: "lead" },
  ];
  // Chapter ExCom seats.
  if (wie) seats.push({ userId: sachini.id, scopeType: "chapter", scopeId: wie.id, branchId: b, role: "excom", positionTitle: "Chair", termStart: "2026-01-01", termEnd: "2026-12-31" });
  if (cs) seats.push({ userId: kavindu.id, scopeType: "chapter", scopeId: cs.id, branchId: b, role: "excom", positionTitle: "Secretary", termStart: "2026-01-01", termEnd: "2026-12-31" });
  if (ras) seats.push({ userId: ravindu.id, scopeType: "chapter", scopeId: ras.id, branchId: b, role: "excom", positionTitle: "Vice Chair", termStart: "2026-01-01", termEnd: "2026-12-31" });
  await db.insert(roleAssignments).values(seats).onConflictDoNothing();

  const now = Date.now();
  const day = 86_400_000;
  const [visit, workshop, orientation, panel] = await db
    .insert(events)
    .values([
      {
        branchId: b,
        chapterId: cs?.id ?? null,
        title: "Industry Visit: WSO2 Colombo",
        type: "industry_visit",
        status: "planning",
        description: "Half-day visit to WSO2 for 40 members. Transport and lunch sponsored. Sample event seeded by Pilott.",
        startsAt: new Date(now + 18 * day),
        endsAt: new Date(now + 18 * day + 5 * 3_600_000),
        venue: "WSO2, Bauddhaloka Mawatha, Colombo 04",
        budgetEstimate: "45000.00",
        leadUserId: kavindu.id,
        createdById: sbAccount.id,
      },
      {
        branchId: b,
        chapterId: ras?.id ?? null,
        title: "Intro to ROS 2 Workshop",
        type: "workshop",
        status: "approved",
        description: "Hands-on robotics workshop for first and second years. Sample event seeded by Pilott.",
        startsAt: new Date(now + 34 * day),
        endsAt: new Date(now + 34 * day + 4 * 3_600_000),
        venue: "New Building B301, SLIIT Malabe",
        budgetEstimate: "20000.00",
        leadUserId: ravindu.id,
        createdById: sbAccount.id,
      },
      {
        branchId: b,
        chapterId: null,
        title: "Freshers' IEEE Orientation",
        type: "outreach",
        status: "completed",
        description: "Introducing IEEE membership benefits to the new intake. Sample event seeded by Pilott.",
        startsAt: new Date(now - 12 * day),
        endsAt: new Date(now - 12 * day + 2 * 3_600_000),
        venue: "Main Auditorium, SLIIT Malabe",
        budgetEstimate: "12000.00",
        budgetActual: "9850.00",
        attendeeCount: 140,
        guestCount: 25,
        leadUserId: sachini.id,
        createdById: sbAccount.id,
      },
      {
        branchId: b,
        chapterId: wie?.id ?? null,
        title: "Women in Tech Panel",
        type: "technical_session",
        status: "proposed",
        description: "Panel with SLIIT alumni working at WSO2, Sysco LABS and 99x. Sample proposal seeded by Pilott.",
        startsAt: new Date(now + 50 * day),
        isOnline: false,
        venue: "TBD",
        leadUserId: dilini.id,
        createdById: dilini.id,
      },
    ])
    .returning();

  // Who organises what. The workshop is a collab: RAS runs it together with CS.
  const organisers = [
    { eventId: visit.id, chapterId: cs?.id },
    { eventId: workshop.id, chapterId: ras?.id },
    { eventId: workshop.id, chapterId: ras ? cs?.id : undefined },
    { eventId: panel.id, chapterId: wie?.id },
  ].filter((o): o is { eventId: string; chapterId: string } => !!o.chapterId);
  if (organisers.length) await db.insert(eventChapters).values(organisers).onConflictDoNothing();

  // Teams under the two events that are being planned.
  const [visitLogistics, visitPublicity, workshopProgram] = await db
    .insert(teams)
    .values([
      { branchId: b, kind: "event", eventId: visit.id, chapterId: visit.chapterId, name: "Logistics", description: "Transport, gate passes and lunch.", color: "peach" },
      { branchId: b, kind: "event", eventId: visit.id, chapterId: visit.chapterId, name: "Publicity", description: "Registration form and posts.", color: "cyan" },
      { branchId: b, kind: "event", eventId: workshop.id, chapterId: workshop.chapterId, name: "Program", description: "Lab setup and the session plan.", color: "purple" },
    ])
    .returning();
  const eventSeats: Seed[] = [
    // Organizing committees: Chair and Vice Chair.
    { userId: kavindu.id, scopeType: "event", scopeId: visit.id, branchId: b, role: "excom", positionTitle: "Chair" },
    { userId: dilini.id, scopeType: "event", scopeId: visit.id, branchId: b, role: "excom", positionTitle: "Vice Chair" },
    { userId: ravindu.id, scopeType: "event", scopeId: workshop.id, branchId: b, role: "excom", positionTitle: "Chair" },
    { userId: kavindu.id, scopeType: "event", scopeId: workshop.id, branchId: b, role: "excom", positionTitle: "Vice Chair" },
    { userId: sachini.id, scopeType: "event", scopeId: orientation.id, branchId: b, role: "excom", positionTitle: "Chair" },
    { userId: dilini.id, scopeType: "event", scopeId: panel.id, branchId: b, role: "excom", positionTitle: "Chair" },
    // Event teams: a lead and members each.
    { userId: ravindu.id, scopeType: "team", scopeId: visitLogistics.id, branchId: b, role: "lead" },
    { userId: dilini.id, scopeType: "team", scopeId: visitLogistics.id, branchId: b, role: "member" },
    { userId: sachini.id, scopeType: "team", scopeId: visitPublicity.id, branchId: b, role: "lead" },
    { userId: kavindu.id, scopeType: "team", scopeId: workshopProgram.id, branchId: b, role: "lead" },
    { userId: dilini.id, scopeType: "team", scopeId: workshopProgram.id, branchId: b, role: "member" },
  ];
  await db.insert(roleAssignments).values(eventSeats).onConflictDoNothing();

  const d = (n: number) => new Date(now + n * day).toISOString().slice(0, 10);
  await db.insert(tasks).values([
    { branchId: b, eventId: visit.id, teamId: null, title: "Confirm visit date with WSO2 HR", status: "done", priority: "high", assigneeUserId: kavindu.id, dueDate: d(-3), createdById: sbAccount.id, completedAt: new Date(now - 2 * day) },
    { branchId: b, eventId: visit.id, teamId: visitLogistics.id, title: "Book 40-seater bus from Malabe", status: "in_progress", priority: "high", assigneeUserId: ravindu.id, dueDate: d(5), createdById: kavindu.id },
    { branchId: b, eventId: visit.id, teamId: visitPublicity.id, title: "Open registration form", status: "todo", priority: "medium", assigneeUserId: sachini.id, dueDate: d(7), createdById: kavindu.id },
    { branchId: b, eventId: visit.id, teamId: visitLogistics.id, title: "Collect student IDs for the gate pass", status: "todo", priority: "medium", assigneeUserId: null, dueDate: d(12), createdById: kavindu.id },
    { branchId: b, eventId: workshop.id, teamId: workshopProgram.id, title: "Reserve lab PCs with ROS 2 installed", status: "in_progress", priority: "high", assigneeUserId: kavindu.id, dueDate: d(10), createdById: ravindu.id },
    { branchId: b, eventId: workshop.id, teamId: null, title: "Design the workshop poster", status: "todo", priority: "medium", assigneeUserId: ravindu.id, dueDate: d(14), createdById: ravindu.id },
    { branchId: b, eventId: null, teamId: finance.id, title: "Submit Q3 expense claims to the Section", status: "todo", priority: "high", assigneeUserId: sachini.id, dueDate: d(2), createdById: sbAccount.id },
    { branchId: b, eventId: null, teamId: program.id, title: "Publish the 2026/27 event calendar", status: "in_progress", priority: "medium", assigneeUserId: kavindu.id, dueDate: d(9), createdById: sbAccount.id },
    { branchId: b, eventId: null, teamId: publicity.id, title: "Membership drive reel for Instagram", status: "todo", priority: "low", assigneeUserId: dilini.id, dueDate: d(16), createdById: ravindu.id },
    { branchId: b, eventId: orientation.id, teamId: null, title: "File the vTools event report", status: "todo", priority: "high", assigneeUserId: sachini.id, dueDate: d(1), createdById: sbAccount.id },
    { branchId: b, eventId: null, teamId: null, title: "Welcome new sign-ups this week", status: "todo", priority: "medium", assigneeUserId: sachini.id, dueDate: d(3), createdById: sbAccount.id },
  ]);

  // Volunteering: two people helped at the orientation through the project registry (one verified,
  // one still to verify), one invitation is waiting, and last month has a Volunteer of the Month.
  await db.insert(eventVolunteers).values([
    { branchId: b, eventId: orientation.id, userId: dilini.id, role: "Registration desk", status: "registered", invitedById: sachini.id },
    { branchId: b, eventId: orientation.id, userId: kavindu.id, role: "Photographer", status: "registered", invitedById: sachini.id },
    { branchId: b, eventId: workshop.id, userId: sachini.id, role: "Compere", status: "invited", invitedById: ravindu.id },
  ]);
  await db.insert(volunteerFeedback).values([
    {
      branchId: b,
      eventId: orientation.id,
      userId: dilini.id,
      status: "verified",
      impactStatement: "Ran the registration desk for 140 freshers, set up the sign-in sheet and handed out the membership leaflets.",
      skills: ["Team Coordination", "Logistics", "Time Management"],
      hours: 6,
      excomComment: "Dilini kept the queue moving all morning and trained two first-years to run the desk next time.",
      verifiedById: sachini.id,
      verifiedAt: new Date(now - 9 * day),
      performanceRating: 5,
      leadershipPoll: "team_lead",
    },
    {
      branchId: b,
      eventId: orientation.id,
      userId: kavindu.id,
      status: "submitted",
      impactStatement: "Photographed the whole session and delivered an edited album for the branch page the same evening.",
      skills: ["Photography", "Social Media Marketing"],
      hours: 4,
    },
  ]);
  const lastMonth = new Date(now - 30 * day);
  await db.insert(awards).values({
    branchId: b,
    userId: dilini.id,
    title: "Volunteer of the Month",
    caption: "For carrying the registration desk at the Freshers' IEEE Orientation and getting two first-years ready to run it.",
    periodMonth: lastMonth.getMonth() + 1,
    periodYear: lastMonth.getFullYear(),
    createdById: sbAccount.id,
  });

  console.log("[pilott] sample committees, teams, events, tasks and volunteering records seeded for /b/sliit");
}

export async function branchHasExcom(db: Db, branchId: string) {
  const [{ n }] = await db
    .select({ n: count() })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.scopeType, "branch"), eq(roleAssignments.scopeId, branchId), eq(roleAssignments.role, "excom")));
  return n > 0;
}

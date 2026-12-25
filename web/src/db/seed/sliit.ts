import fs from "node:fs/promises";
import path from "node:path";
import { and, count, eq, inArray } from "drizzle-orm";
import type { Db } from "../client";
import {
  activityLog,
  awards,
  chapterCatalog,
  chapters,
  eventChapters,
  events,
  eventVolunteers,
  ieeeMembers,
  roleAssignments,
  serviceLetterRequests,
  studentBranches,
  tasks,
  teams,
  users,
  volunteerFeedback,
  type Event,
  type EventStatus,
  type EventType,
  type MembershipStatus,
  type Team,
  type User,
} from "../schema";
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

export const DEMO_PASSWORD = "Pilott@2026";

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

const MARKER = "Student Branch AGM 2025";

type DemoPerson = {
  email: string;
  firstName: string;
  lastName: string;
  headline: string;
  degreeProgram: string;
  graduationYear: number;
  verified: boolean;
  unpaid?: boolean;
  memberNumber: string;
};

const DEMO: DemoPerson[] = [
  { email: "nuwan@demo.pilott.local", firstName: "Nuwan", lastName: "Bandara", headline: "SB Chair · Computer Science 2026", degreeProgram: "Computer Science", graduationYear: 2026, verified: true, memberNumber: "99001001" },
  { email: "sachini@demo.pilott.local", firstName: "Sachini", lastName: "Fernando", headline: "SB Secretary · WIE Chair · Information Technology 2026", degreeProgram: "Information Technology", graduationYear: 2026, verified: true, memberNumber: "99001002" },
  { email: "kavindu@demo.pilott.local", firstName: "Kavindu", lastName: "Perera", headline: "CS chapter Secretary · Software Engineering 2027", degreeProgram: "Software Engineering", graduationYear: 2027, verified: true, memberNumber: "99001003" },
  { email: "ravindu@demo.pilott.local", firstName: "Ravindu", lastName: "Silva", headline: "RAS Vice Chair · Computer Systems Engineering 2028", degreeProgram: "Computer Systems Engineering", graduationYear: 2028, verified: true, memberNumber: "99001004" },
  { email: "pasindu@demo.pilott.local", firstName: "Pasindu", lastName: "Wickramasinghe", headline: "IAS Chair · Electrical Engineering 2027", degreeProgram: "Electrical Engineering", graduationYear: 2027, verified: true, memberNumber: "99001005" },
  { email: "dilini@demo.pilott.local", firstName: "Dilini", lastName: "Jayasuriya", headline: "Volunteer · Data Science 2028", degreeProgram: "Data Science", graduationYear: 2028, verified: true, memberNumber: "99001006" },
  { email: "maleesha@demo.pilott.local", firstName: "Maleesha", lastName: "Gunasekara", headline: "Volunteer · Software Engineering 2027", degreeProgram: "Software Engineering", graduationYear: 2027, verified: true, memberNumber: "99001007" },
  { email: "amaya@demo.pilott.local", firstName: "Amaya", lastName: "Senanayake", headline: "Volunteer · Information Systems 2029", degreeProgram: "Information Systems", graduationYear: 2029, verified: true, memberNumber: "99001008" },
  { email: "tharindu@demo.pilott.local", firstName: "Tharindu", lastName: "Rajapaksha", headline: "Volunteer · Computer Networks 2028", degreeProgram: "Computer Networks", graduationYear: 2028, verified: false, memberNumber: "99001009" },
  { email: "ishara@demo.pilott.local", firstName: "Ishara", lastName: "Mendis", headline: "Volunteer · Interactive Media 2029", degreeProgram: "Interactive Media", graduationYear: 2029, verified: false, memberNumber: "99001010" },
  { email: "nethmi@demo.pilott.local", firstName: "Nethmi", lastName: "Karunaratne", headline: "Volunteer · Cyber Security 2028", degreeProgram: "Cyber Security", graduationYear: 2028, verified: true, memberNumber: "99001011" },
  { email: "anjali@demo.pilott.local", firstName: "Anjali", lastName: "De Silva", headline: "Member · unpaid IEEE dues · IT 2027", degreeProgram: "Information Technology", graduationYear: 2027, verified: true, unpaid: true, memberNumber: "99001012" },
];

/**
 * Full local demo: every role, event status, volunteering state, letter status and a bit of
 * activity. Idempotent — skip if the AGM marker event is already there; otherwise fill gaps.
 */
export async function seedSliitSamples(db: Db, branch: { id: string; university: string | null }, sbAccount: User) {
  const [{ n: already }] = await db.select({ n: count() }).from(events).where(and(eq(events.branchId, branch.id), eq(events.title, MARKER)));
  if (already > 0) return;

  const catalog = await db.select().from(chapterCatalog).where(inArray(chapterCatalog.code, ["WIE", "CS", "RAS", "IAS", "ComSoc"]));
  const existingChapters = await db.select().from(chapters).where(eq(chapters.branchId, branch.id));
  const have = new Set(existingChapters.map((c) => c.catalogId));
  const missing = catalog.filter((c) => !have.has(c.id));
  if (missing.length) {
    await db.insert(chapters).values(missing.map((c) => ({ branchId: branch.id, catalogId: c.id, name: chapterDisplayName(c, branch.university), slug: slugify(c.code) })));
  }
  const chapterRows = await db.select().from(chapters).where(eq(chapters.branchId, branch.id));
  const byCode = (code: string) => chapterRows.find((ch) => ch.catalogId === catalog.find((c) => c.code === code)?.id);

  const password = await hashPassword(DEMO_PASSWORD);
  for (const d of DEMO) {
    await db
      .insert(users)
      .values({
        email: d.email,
        passwordHash: password,
        firstName: d.firstName,
        lastName: d.lastName,
        handle: await suggestHandle(db, d.firstName, d.lastName),
        headline: d.headline,
        bio: "Sample account seeded by Pilott. Password: Pilott@2026. Safe to remove.",
        university: branch.university,
        degreeProgram: d.degreeProgram,
        graduationYear: d.graduationYear,
        verifiedAt: d.verified ? new Date() : null,
        memberStatus: d.unpaid ? "arrears" : d.verified ? "active" : "unknown",
        emailVerifiedAt: new Date(),
        onboardedAt: new Date(),
        phone: `077${d.memberNumber.slice(-7)}`,
      })
      .onConflictDoNothing();
  }

  const people = await db.select().from(users).where(inArray(users.email, DEMO.map((d) => d.email)));
  const u = (first: string) => people.find((p) => p.firstName === first);
  const nuwan = u("Nuwan");
  const sachini = u("Sachini");
  const kavindu = u("Kavindu");
  const ravindu = u("Ravindu");
  const pasindu = u("Pasindu");
  const dilini = u("Dilini");
  const maleesha = u("Maleesha");
  const amaya = u("Amaya");
  const tharindu = u("Tharindu");
  const ishara = u("Ishara");
  const nethmi = u("Nethmi");
  const anjali = u("Anjali");
  if (!nuwan || !sachini || !kavindu || !ravindu || !pasindu || !dilini || !maleesha || !amaya || !tharindu || !ishara || !nethmi || !anjali) {
    console.warn("[pilott] demo people missing after insert; seed aborted");
    return;
  }

  const b = branch.id;
  for (const d of DEMO) {
    const person = people.find((p) => p.email === d.email);
    if (!person) continue;
    const status: MembershipStatus = d.unpaid ? "arrears" : d.verified ? "active" : "unknown";
    const [member] = await db
      .insert(ieeeMembers)
      .values({
        memberNumber: d.memberNumber,
        email: d.email,
        firstName: d.firstName,
        lastName: d.lastName,
        grade: "Student Member",
        status,
        statusRaw: d.unpaid ? "Arrears" : d.verified ? "Active" : "Unknown",
        paidThrough: d.unpaid ? "2025" : "2026",
        university: branch.university,
        program: d.degreeProgram,
        branchId: b,
      })
      .onConflictDoNothing()
      .returning();
    const row = member ?? (await db.select().from(ieeeMembers).where(eq(ieeeMembers.memberNumber, d.memberNumber)).then((r) => r[0]));
    if (row && !person.ieeeMemberId) await applyRosterToUser(db, person.id, row);
  }

  const wie = byCode("WIE");
  const cs = byCode("CS");
  const ras = byCode("RAS");
  const ias = byCode("IAS");
  const comsoc = byCode("ComSoc");

  const program = await ensureTeam(db, { branchId: b, name: "Program Team", description: "Plans the yearly calendar and runs sessions.", color: "indigo" });
  const publicity = await ensureTeam(db, { branchId: b, name: "Publicity Team", description: "Posters, socials and the newsletter.", color: "orange" });
  const finance = await ensureTeam(db, { branchId: b, name: "Finance Team", description: "Budgets, sponsors and reimbursements.", color: "mint" });
  const design = await ensureTeam(db, { branchId: b, name: "Design Team", description: "Graphics, certificates and the look of the branch.", color: "purple" });

  const now = Date.now();
  const day = 86_400_000;
  const when = (days: number, hours = 0) => new Date(now + days * day + hours * 3_600_000);
  const iso = (days: number) => when(days).toISOString().slice(0, 10);

  const visit = await ensureEvent(db, {
    branchId: b,
    chapterId: cs?.id ?? null,
    title: "Industry Visit: WSO2 Colombo",
    type: "industry_visit",
    status: "planning",
    description: "Half-day visit to WSO2 for 40 members. Transport and lunch sponsored.",
    startsAt: when(18),
    endsAt: when(18, 5),
    venue: "WSO2, Bauddhaloka Mawatha, Colombo 04",
    budgetEstimate: "45000.00",
    leadUserId: kavindu.id,
    createdById: kavindu.id,
  });
  const workshop = await ensureEvent(db, {
    branchId: b,
    chapterId: ras?.id ?? null,
    title: "Intro to ROS 2 Workshop",
    type: "workshop",
    status: "approved",
    description: "Hands-on robotics workshop for first and second years.",
    startsAt: when(34),
    endsAt: when(34, 4),
    venue: "New Building B301, SLIIT Malabe",
    budgetEstimate: "20000.00",
    leadUserId: ravindu.id,
    createdById: ravindu.id,
  });
  const orientation = await ensureEvent(db, {
    branchId: b,
    chapterId: null,
    title: "Freshers' IEEE Orientation",
    type: "outreach",
    status: "completed",
    description: "Introducing IEEE membership benefits to the new intake.",
    startsAt: when(-12),
    endsAt: when(-12, 2),
    venue: "Main Auditorium, SLIIT Malabe",
    budgetEstimate: "12000.00",
    budgetActual: "9850.00",
    attendeeCount: 140,
    guestCount: 25,
    leadUserId: sachini.id,
    createdById: sachini.id,
  });
  const panel = await ensureEvent(db, {
    branchId: b,
    chapterId: wie?.id ?? null,
    title: "Women in Tech Panel",
    type: "technical_session",
    status: "proposed",
    description: "Panel with SLIIT alumni at WSO2, Sysco LABS and 99x. Waiting on the Student Branch account to approve.",
    startsAt: when(50),
    venue: "TBD",
    leadUserId: null,
    createdById: amaya.id,
  });
  const gitNight = await ensureEvent(db, {
    branchId: b,
    chapterId: cs?.id ?? null,
    title: "Intro to Git for First Years",
    type: "webinar",
    status: "proposed",
    description: "Proposed by a volunteer. Online evening session. SB account still has to approve it.",
    startsAt: when(21),
    endsAt: when(21, 2),
    isOnline: true,
    venue: "Zoom",
    leadUserId: null,
    createdById: tharindu.id,
  });
  const ieeeDay = await ensureEvent(db, {
    branchId: b,
    chapterId: null,
    title: "IEEE Day Celebration",
    type: "social",
    status: "scheduled",
    description: "Cake, chapter booths and a photo wall on the mall.",
    startsAt: when(8),
    endsAt: when(8, 4),
    venue: "SLIIT Malabe mall",
    budgetEstimate: "35000.00",
    leadUserId: nuwan.id,
    createdById: nuwan.id,
  });
  const webinar = await ensureEvent(db, {
    branchId: b,
    chapterId: comsoc?.id ?? ias?.id ?? null,
    title: "5G and Beyond webinar",
    type: "webinar",
    status: "approved",
    description: "Guest talk with Dialog Axiata. Online.",
    startsAt: when(27),
    endsAt: when(27, 1.5),
    isOnline: true,
    venue: "Microsoft Teams",
    budgetEstimate: "0.00",
    leadUserId: pasindu.id,
    createdById: pasindu.id,
  });
  const sprint = await ensureEvent(db, {
    branchId: b,
    chapterId: cs?.id ?? null,
    title: "CodeSprint 24-hour Hackathon",
    type: "competition",
    status: "completed",
    description: "Overnight hackathon. Feedback is in — the chair still has to verify hours.",
    startsAt: when(-20),
    endsAt: when(-19),
    venue: "New Building labs, SLIIT Malabe",
    budgetEstimate: "80000.00",
    budgetActual: "74200.00",
    attendeeCount: 96,
    guestCount: 8,
    leadUserId: kavindu.id,
    createdById: maleesha.id,
  });
  const agm = await ensureEvent(db, {
    branchId: b,
    chapterId: null,
    title: MARKER,
    type: "other",
    status: "reported",
    description: "Annual general meeting. Report already filed.",
    startsAt: when(-80),
    endsAt: when(-80, 3),
    venue: "Main Auditorium, SLIIT Malabe",
    budgetEstimate: "25000.00",
    budgetActual: "22100.00",
    attendeeCount: 85,
    guestCount: 12,
    reportNotes: "Quorum met. 2026 ExCom elected. vTools report filed the same week.",
    reportSubmittedAt: when(-70),
    leadUserId: nuwan.id,
    createdById: sbAccount.id,
  });
  const cancelled = await ensureEvent(db, {
    branchId: b,
    chapterId: ias?.id ?? null,
    title: "Factory visit: Hayleys",
    type: "industry_visit",
    status: "cancelled",
    description: "Cancelled after the host postponed the plant tour.",
    startsAt: when(-5),
    venue: "Hayleys, Kelaniya",
    leadUserId: pasindu.id,
    createdById: pasindu.id,
  });

  const organisers = [
    { eventId: visit.id, chapterId: cs?.id },
    { eventId: workshop.id, chapterId: ras?.id },
    { eventId: workshop.id, chapterId: cs?.id },
    { eventId: panel.id, chapterId: wie?.id },
    { eventId: gitNight.id, chapterId: cs?.id },
    { eventId: webinar.id, chapterId: comsoc?.id ?? ias?.id },
    { eventId: sprint.id, chapterId: cs?.id },
    { eventId: cancelled.id, chapterId: ias?.id },
  ].filter((o): o is { eventId: string; chapterId: string } => !!o.chapterId);
  if (organisers.length) await db.insert(eventChapters).values(organisers).onConflictDoNothing();

  const visitLogistics = await ensureTeam(db, { branchId: b, kind: "event", eventId: visit.id, chapterId: visit.chapterId, name: "Logistics", description: "Transport, gate passes and lunch.", color: "peach" });
  const visitPublicity = await ensureTeam(db, { branchId: b, kind: "event", eventId: visit.id, chapterId: visit.chapterId, name: "Publicity", description: "Registration form and posts.", color: "cyan" });
  const workshopProgram = await ensureTeam(db, { branchId: b, kind: "event", eventId: workshop.id, chapterId: workshop.chapterId, name: "Program", description: "Lab setup and the session plan.", color: "purple" });
  const sprintMentors = await ensureTeam(db, { branchId: b, kind: "event", eventId: sprint.id, chapterId: sprint.chapterId, name: "Mentors", description: "Overnight mentors and judging.", color: "sky" });

  const term = { termStart: "2026-01-01", termEnd: "2026-12-31" } as const;
  const seats: Seed[] = [
    { userId: nuwan.id, scopeType: "branch", scopeId: b, branchId: b, role: "excom", positionTitle: "Chair", ...term },
    { userId: sachini.id, scopeType: "branch", scopeId: b, branchId: b, role: "excom", positionTitle: "Secretary", ...term },
    { userId: kavindu.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    { userId: ravindu.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    { userId: pasindu.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    { userId: dilini.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    { userId: maleesha.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    { userId: amaya.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    { userId: tharindu.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    { userId: ishara.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    { userId: nethmi.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    { userId: anjali.id, scopeType: "branch", scopeId: b, branchId: b, role: "volunteer" },
    { userId: kavindu.id, scopeType: "team", scopeId: program.id, branchId: b, role: "lead" },
    { userId: dilini.id, scopeType: "team", scopeId: program.id, branchId: b, role: "member" },
    { userId: ravindu.id, scopeType: "team", scopeId: publicity.id, branchId: b, role: "lead" },
    { userId: ishara.id, scopeType: "team", scopeId: publicity.id, branchId: b, role: "member" },
    { userId: sachini.id, scopeType: "team", scopeId: finance.id, branchId: b, role: "lead" },
    { userId: anjali.id, scopeType: "team", scopeId: design.id, branchId: b, role: "lead" },
    { userId: kavindu.id, scopeType: "event", scopeId: visit.id, branchId: b, role: "excom", positionTitle: "Chair" },
    { userId: dilini.id, scopeType: "event", scopeId: visit.id, branchId: b, role: "excom", positionTitle: "Vice Chair" },
    { userId: ravindu.id, scopeType: "event", scopeId: workshop.id, branchId: b, role: "excom", positionTitle: "Chair" },
    { userId: kavindu.id, scopeType: "event", scopeId: workshop.id, branchId: b, role: "excom", positionTitle: "Vice Chair" },
    { userId: sachini.id, scopeType: "event", scopeId: orientation.id, branchId: b, role: "excom", positionTitle: "Chair" },
    { userId: nuwan.id, scopeType: "event", scopeId: ieeeDay.id, branchId: b, role: "excom", positionTitle: "Chair" },
    { userId: sachini.id, scopeType: "event", scopeId: ieeeDay.id, branchId: b, role: "excom", positionTitle: "Vice Chair" },
    { userId: pasindu.id, scopeType: "event", scopeId: webinar.id, branchId: b, role: "excom", positionTitle: "Chair" },
    { userId: kavindu.id, scopeType: "event", scopeId: sprint.id, branchId: b, role: "excom", positionTitle: "Chair" },
    { userId: maleesha.id, scopeType: "event", scopeId: sprint.id, branchId: b, role: "excom", positionTitle: "Vice Chair" },
    { userId: nuwan.id, scopeType: "event", scopeId: agm.id, branchId: b, role: "excom", positionTitle: "Chair" },
    { userId: pasindu.id, scopeType: "event", scopeId: cancelled.id, branchId: b, role: "excom", positionTitle: "Chair" },
    { userId: ravindu.id, scopeType: "team", scopeId: visitLogistics.id, branchId: b, role: "lead" },
    { userId: dilini.id, scopeType: "team", scopeId: visitLogistics.id, branchId: b, role: "member" },
    { userId: sachini.id, scopeType: "team", scopeId: visitPublicity.id, branchId: b, role: "lead" },
    { userId: kavindu.id, scopeType: "team", scopeId: workshopProgram.id, branchId: b, role: "lead" },
    { userId: nethmi.id, scopeType: "team", scopeId: workshopProgram.id, branchId: b, role: "member" },
    { userId: kavindu.id, scopeType: "team", scopeId: sprintMentors.id, branchId: b, role: "lead" },
    { userId: dilini.id, scopeType: "team", scopeId: sprintMentors.id, branchId: b, role: "member" },
  ];
  if (wie) seats.push({ userId: sachini.id, scopeType: "chapter", scopeId: wie.id, branchId: b, role: "excom", positionTitle: "Chair", ...term });
  if (cs) seats.push({ userId: kavindu.id, scopeType: "chapter", scopeId: cs.id, branchId: b, role: "excom", positionTitle: "Secretary", ...term });
  if (ras) seats.push({ userId: ravindu.id, scopeType: "chapter", scopeId: ras.id, branchId: b, role: "excom", positionTitle: "Vice Chair", ...term });
  if (ias) seats.push({ userId: pasindu.id, scopeType: "chapter", scopeId: ias.id, branchId: b, role: "excom", positionTitle: "Chair", ...term });
  await db.insert(roleAssignments).values(seats).onConflictDoNothing();

  const [{ n: taskCount }] = await db.select({ n: count() }).from(tasks).where(eq(tasks.branchId, b));
  if (taskCount === 0) {
    await db.insert(tasks).values([
      { branchId: b, eventId: visit.id, teamId: null, title: "Confirm visit date with WSO2 HR", status: "done", priority: "high", assigneeUserId: kavindu.id, dueDate: iso(-3), createdById: sbAccount.id, completedAt: when(-2) },
      { branchId: b, eventId: visit.id, teamId: visitLogistics.id, title: "Book 40-seater bus from Malabe", status: "in_progress", priority: "high", assigneeUserId: ravindu.id, dueDate: iso(5), createdById: kavindu.id },
      { branchId: b, eventId: visit.id, teamId: visitPublicity.id, title: "Open registration form", status: "todo", priority: "medium", assigneeUserId: sachini.id, dueDate: iso(7), createdById: kavindu.id },
      { branchId: b, eventId: visit.id, teamId: visitLogistics.id, title: "Collect student IDs for the gate pass", status: "todo", priority: "medium", assigneeUserId: null, dueDate: iso(12), createdById: kavindu.id },
      { branchId: b, eventId: workshop.id, teamId: workshopProgram.id, title: "Reserve lab PCs with ROS 2 installed", status: "in_progress", priority: "high", assigneeUserId: kavindu.id, dueDate: iso(10), createdById: ravindu.id },
      { branchId: b, eventId: workshop.id, teamId: null, title: "Design the workshop poster", status: "todo", priority: "medium", assigneeUserId: ravindu.id, dueDate: iso(14), createdById: ravindu.id },
      { branchId: b, eventId: ieeeDay.id, teamId: null, title: "Order the IEEE Day cake", status: "todo", priority: "high", assigneeUserId: sachini.id, dueDate: iso(4), createdById: nuwan.id },
      { branchId: b, eventId: sprint.id, teamId: sprintMentors.id, title: "Send thank-you notes to mentors", status: "todo", priority: "medium", assigneeUserId: maleesha.id, dueDate: iso(2), createdById: maleesha.id },
      { branchId: b, eventId: null, teamId: finance.id, title: "Submit Q3 expense claims to the Section", status: "todo", priority: "high", assigneeUserId: sachini.id, dueDate: iso(2), createdById: sbAccount.id },
      { branchId: b, eventId: null, teamId: program.id, title: "Publish the 2026/27 event calendar", status: "in_progress", priority: "medium", assigneeUserId: kavindu.id, dueDate: iso(9), createdById: sbAccount.id },
      { branchId: b, eventId: null, teamId: publicity.id, title: "Membership drive reel for Instagram", status: "todo", priority: "low", assigneeUserId: ishara.id, dueDate: iso(16), createdById: ravindu.id },
      { branchId: b, eventId: orientation.id, teamId: null, title: "File the vTools event report", status: "todo", priority: "high", assigneeUserId: sachini.id, dueDate: iso(1), createdById: sbAccount.id },
      { branchId: b, eventId: null, teamId: null, title: "Welcome new sign-ups this week", status: "todo", priority: "medium", assigneeUserId: nuwan.id, dueDate: iso(3), createdById: sbAccount.id },
      { branchId: b, eventId: webinar.id, teamId: null, title: "Confirm Dialog speaker slot", status: "in_progress", priority: "high", assigneeUserId: pasindu.id, dueDate: iso(6), createdById: pasindu.id },
    ]);
  }

  await db
    .insert(eventVolunteers)
    .values([
      { branchId: b, eventId: orientation.id, userId: dilini.id, role: "Registration desk", status: "registered", invitedById: sachini.id },
      { branchId: b, eventId: orientation.id, userId: kavindu.id, role: "Photographer", status: "registered", invitedById: sachini.id },
      { branchId: b, eventId: orientation.id, userId: amaya.id, role: "Usher", status: "registered", invitedById: sachini.id },
      { branchId: b, eventId: workshop.id, userId: sachini.id, role: "Compere", status: "invited", invitedById: ravindu.id },
      { branchId: b, eventId: visit.id, userId: ishara.id, role: "Photographer", status: "invited", invitedById: kavindu.id },
      { branchId: b, eventId: visit.id, userId: tharindu.id, role: "OC Member", status: "requested", note: "I can help with the bus list and the gate pass.", invitedById: null },
      { branchId: b, eventId: workshop.id, userId: nethmi.id, role: "Lab assistant", status: "registered", leaveReason: "Clash with a mid-semester exam on the same Saturday.", invitedById: ravindu.id },
      { branchId: b, eventId: sprint.id, userId: dilini.id, role: "Mentor coordinator", status: "registered", invitedById: maleesha.id },
      { branchId: b, eventId: sprint.id, userId: amaya.id, role: "Registration desk", status: "registered", invitedById: maleesha.id },
      { branchId: b, eventId: sprint.id, userId: nethmi.id, role: "Night shift usher", status: "registered", invitedById: maleesha.id },
      { branchId: b, eventId: ieeeDay.id, userId: anjali.id, role: "Design", status: "requested", note: "I can do the photo-wall boards.", invitedById: null },
      { branchId: b, eventId: agm.id, userId: dilini.id, role: "Minutes", status: "registered", invitedById: nuwan.id },
    ])
    .onConflictDoNothing();

  await db
    .insert(volunteerFeedback)
    .values([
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
        verifiedAt: when(-9),
        performanceRating: 5,
        leadershipPoll: "team_lead",
        submittedAt: when(-11),
      },
      {
        branchId: b,
        eventId: orientation.id,
        userId: kavindu.id,
        status: "submitted",
        impactStatement: "Photographed the whole session and delivered an edited album for the branch page the same evening.",
        skills: ["Photography", "Social Media Marketing"],
        hours: 4,
        submittedAt: when(-2),
      },
      {
        branchId: b,
        eventId: sprint.id,
        userId: dilini.id,
        status: "submitted",
        impactStatement: "Coordinated eight industry mentors overnight, kept the judging sheet on time, and briefed the winners.",
        skills: ["Leadership", "Event Planning", "Team Coordination"],
        hours: 14,
        submittedAt: when(-3),
      },
      {
        branchId: b,
        eventId: sprint.id,
        userId: nethmi.id,
        status: "submitted",
        impactStatement: "Covered the 2am–6am hall shift, restocked water and logged two medical-kit uses.",
        skills: ["Logistics", "Time Management"],
        hours: 8,
        submittedAt: when(-1),
      },
      {
        branchId: b,
        eventId: agm.id,
        userId: dilini.id,
        status: "verified",
        impactStatement: "Took minutes of the AGM and circulated them to the ExCom within two days.",
        skills: ["Content Writing", "Event Planning"],
        hours: 5,
        excomComment: "Clear minutes. Ready to take Secretary work next year.",
        verifiedById: nuwan.id,
        verifiedAt: when(-68),
        performanceRating: 4,
        leadershipPoll: "event_chair",
        submittedAt: when(-75),
      },
    ])
    .onConflictDoNothing();

  const y = new Date().getFullYear();
  await db
    .insert(serviceLetterRequests)
    .values([
      { branchId: b, userId: dilini.id, year: y, status: "pending", neededBy: iso(40), estimatedDelivery: iso(20), eventIds: [orientation.id, agm.id], note: "For an internship application at WSO2." },
      { branchId: b, userId: kavindu.id, year: y, status: "in_progress", neededBy: iso(35), estimatedDelivery: iso(14), eventIds: [orientation.id], processedById: sachini.id },
      { branchId: b, userId: sachini.id, year: y - 1, status: "ready", neededBy: iso(-10), estimatedDelivery: iso(-5), eventIds: [agm.id], processedById: nuwan.id },
      { branchId: b, userId: ravindu.id, year: y - 1, status: "delivered", neededBy: iso(-40), estimatedDelivery: iso(-30), eventIds: [agm.id], processedById: nuwan.id },
      { branchId: b, userId: pasindu.id, year: y, status: "rejected", neededBy: iso(32), estimatedDelivery: iso(16), eventIds: [cancelled.id], adminNote: "The factory visit was cancelled, so it cannot go on a service letter. Pick a completed event.", processedById: sachini.id },
    ])
    .onConflictDoNothing();

  const lastMonth = when(-30);
  await db.insert(awards).values([
    {
      branchId: b,
      userId: dilini.id,
      title: "Volunteer of the Month",
      caption: "For carrying the registration desk at the Freshers' IEEE Orientation and getting two first-years ready to run it.",
      periodMonth: lastMonth.getMonth() + 1,
      periodYear: lastMonth.getFullYear(),
      createdById: sbAccount.id,
    },
    {
      branchId: b,
      userId: nuwan.id,
      title: "Volunteer of the Year",
      caption: "For chairing the Student Branch through the AGM and IEEE Day planning.",
      periodMonth: null,
      periodYear: lastMonth.getFullYear(),
      createdById: sbAccount.id,
    },
  ]);

  await db.insert(activityLog).values([
    { branchId: b, actorUserId: sbAccount.id, action: "event.status", entityType: "event", entityId: agm.id, summary: `"${MARKER}" moved to reported`, createdAt: when(-70) },
    { branchId: b, actorUserId: nuwan.id, action: "award.given", entityType: "user", entityId: dilini.id, summary: `Dilini Jayasuriya named Volunteer of the Month`, createdAt: when(-28) },
    { branchId: b, actorUserId: sachini.id, action: "event.created", entityType: "event", entityId: orientation.id, summary: `Event "Freshers' IEEE Orientation" created and approved`, createdAt: when(-40) },
    { branchId: b, actorUserId: kavindu.id, action: "event.created", entityType: "event", entityId: visit.id, summary: `Event "Industry Visit: WSO2 Colombo" proposed`, createdAt: when(-6) },
    { branchId: b, actorUserId: sbAccount.id, action: "event.status", entityType: "event", entityId: visit.id, summary: `"Industry Visit: WSO2 Colombo" moved to planning`, createdAt: when(-5) },
    { branchId: b, actorUserId: amaya.id, action: "oc.registered", entityType: "event", entityId: orientation.id, summary: `Amaya Senanayake joined the OC of "Freshers' IEEE Orientation"`, createdAt: when(-15) },
    { branchId: b, actorUserId: amaya.id, action: "event.created", entityType: "event", entityId: panel.id, summary: `Event "Women in Tech Panel" proposed`, createdAt: when(-4) },
    { branchId: b, actorUserId: tharindu.id, action: "oc.requested", entityType: "event", entityId: visit.id, summary: `Tharindu Rajapaksha asked to volunteer for "Industry Visit: WSO2 Colombo"`, createdAt: when(-1) },
    { branchId: b, actorUserId: nethmi.id, action: "oc.leave_asked", entityType: "event", entityId: workshop.id, summary: `Nethmi Karunaratne asked to leave the OC of "Intro to ROS 2 Workshop"`, createdAt: when(-0.5) },
    { branchId: b, actorUserId: dilini.id, action: "feedback.submitted", entityType: "event", entityId: sprint.id, summary: `Dilini Jayasuriya shared feedback on "CodeSprint 24-hour Hackathon"`, createdAt: when(-3) },
    { branchId: b, actorUserId: maleesha.id, action: "event.created", entityType: "event", entityId: sprint.id, summary: `Event "CodeSprint 24-hour Hackathon" proposed`, createdAt: when(-45) },
    { branchId: b, actorUserId: sachini.id, action: "letter.requested", entityType: "user", entityId: dilini.id, summary: `Dilini Jayasuriya asked for a service letter`, createdAt: when(-2) },
  ]);

  console.log("[pilott] full demo seeded for /b/sliit");
  console.log(`[pilott] demo password for every sample account: ${DEMO_PASSWORD}`);
  console.log("[pilott]   sliit.ieee@gmail.com     Student Branch account (approve / admin console)");
  console.log("[pilott]   nuwan@demo.pilott.local   SB Chair");
  console.log("[pilott]   sachini@demo.pilott.local SB Secretary + WIE Chair (verify feedback, letters)");
  console.log("[pilott]   kavindu@demo.pilott.local CS Secretary + WSO2 visit / CodeSprint chair");
  console.log("[pilott]   maleesha@demo.pilott.local CodeSprint vice chair (volunteer; cannot chair)");
  console.log("[pilott]   amaya@demo.pilott.local   volunteer (own activity, feedback due, propose only)");
}

async function ensureTeam(
  db: Db,
  values: {
    branchId: string;
    name: string;
    description?: string;
    color: string;
    kind?: "standing" | "event";
    eventId?: string | null;
    chapterId?: string | null;
  },
): Promise<Team> {
  const rows = await db.select().from(teams).where(and(eq(teams.branchId, values.branchId), eq(teams.name, values.name)));
  const hit = values.eventId ? rows.find((t) => t.eventId === values.eventId) : rows.find((t) => t.kind === "standing");
  if (hit) return hit;
  const [created] = await db
    .insert(teams)
    .values({
      branchId: values.branchId,
      name: values.name,
      description: values.description,
      color: values.color,
      kind: values.kind ?? "standing",
      eventId: values.eventId ?? null,
      chapterId: values.chapterId ?? null,
    })
    .returning();
  return created;
}

async function ensureEvent(
  db: Db,
  values: {
    branchId: string;
    chapterId: string | null;
    title: string;
    type: EventType;
    status: EventStatus;
    description: string;
    startsAt?: Date;
    endsAt?: Date;
    venue?: string;
    isOnline?: boolean;
    budgetEstimate?: string;
    budgetActual?: string;
    attendeeCount?: number;
    guestCount?: number;
    reportNotes?: string;
    reportSubmittedAt?: Date;
    leadUserId: string | null;
    createdById: string;
  },
): Promise<Event> {
  const [hit] = await db.select().from(events).where(and(eq(events.branchId, values.branchId), eq(events.title, values.title))).limit(1);
  if (hit) return hit;
  const [created] = await db.insert(events).values(values).returning();
  return created;
}

export async function branchHasExcom(db: Db, branchId: string) {
  const [{ n }] = await db
    .select({ n: count() })
    .from(roleAssignments)
    .where(and(eq(roleAssignments.scopeType, "branch"), eq(roleAssignments.scopeId, branchId), eq(roleAssignments.role, "excom")));
  return n > 0;
}

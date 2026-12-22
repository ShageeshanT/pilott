import type { EventStatus, EventType, LeadershipPoll, MembershipStatus, OcStatus, Role, ScopeType, ServiceLetterStatus, TaskPriority, TaskStatus } from "@/db/schema";
import { chapterShort } from "./utils";

export const CHIP_COLORS = [
  "sky",
  "cyan",
  "orange",
  "yellow",
  "seafoam",
  "sand",
  "lemon",
  "slate",
  "peach",
  "mint",
  "aqua",
  "indigo",
  "magenta",
  "purple",
  "rose",
  "lime",
  "amber",
  "zinc",
] as const;
export type ChipColor = (typeof CHIP_COLORS)[number];

/**
 * A role row means different things at different levels, so labels key on (scope, role):
 * the Student Branch account (owner) → SB ExCom → chapter ExCom → event committee → team lead / member → volunteer.
 */
export type RoleKey = "owner" | "sb_excom" | "chapter_excom" | "event_excom" | "lead" | "member" | "volunteer";

export function roleKey(r: { scopeType: ScopeType; role: Role }): RoleKey {
  if (r.role === "owner") return "owner";
  if (r.role === "excom") return r.scopeType === "branch" ? "sb_excom" : r.scopeType === "chapter" ? "chapter_excom" : "event_excom";
  return r.role;
}

export const ROLE_LABELS: Record<RoleKey, string> = {
  owner: "Student Branch",
  sb_excom: "SB ExCom",
  chapter_excom: "Chapter ExCom",
  event_excom: "Event committee",
  lead: "Team lead",
  member: "Team member",
  volunteer: "Volunteer",
};

export const ROLE_COLORS: Record<RoleKey, ChipColor> = {
  owner: "magenta",
  sb_excom: "indigo",
  chapter_excom: "purple",
  event_excom: "orange",
  lead: "cyan",
  member: "mint",
  volunteer: "zinc",
};

/** One short line for a role row, e.g. "Chair · SB", "Secretary · IEEE CS", "Vice Chair · Intro to ROS 2", "Publicity lead". */
export function describeRole(r: { scopeType: ScopeType; role: Role; positionTitle: string | null; scopeName: string | null }) {
  const key = roleKey(r);
  switch (key) {
    case "owner":
      return "Student Branch account";
    case "sb_excom":
      return `${r.positionTitle ?? "ExCom"} · SB`;
    case "chapter_excom":
      return `${r.positionTitle ?? "ExCom"}${r.scopeName ? ` · ${chapterShort(r.scopeName)}` : ""}`;
    case "event_excom":
      return `${r.positionTitle ?? "Committee"}${r.scopeName ? ` · ${r.scopeName}` : ""}`;
    case "lead":
      return r.scopeName ? `${r.scopeName} lead` : "Team lead";
    case "member":
      return r.scopeName ?? "Team member";
    default:
      return "Volunteer";
  }
}

/** Seats on the Student Branch executive committee. */
export const BRANCH_POSITIONS = [
  "Chair",
  "Vice Chair",
  "Secretary",
  "Treasurer",
  "Webmaster",
  "Membership Development Officer",
  "Publicity Officer",
  "Program Coordinator",
  "Industry Relations Coordinator",
  "Editor",
  "Branch Counselor",
  "Branch Mentor",
  "Executive Committee Member",
] as const;

/** Seats on a chapter or affinity group executive committee. */
export const CHAPTER_POSITIONS = [
  "Chair",
  "Vice Chair",
  "Secretary",
  "Treasurer",
  "Webmaster",
  "Program Coordinator",
  "Publicity Coordinator",
  "Chapter Advisor",
  "Committee Member",
] as const;

/** Seats on an event's organizing committee. Team leads and members live on the event's teams instead. */
export const EVENT_POSITIONS = ["Chair", "Vice Chair", "Secretary", "Treasurer", "Committee Member"] as const;

/** Typical teams under an event, offered as quick picks when the committee sets up its teams. */
export const EVENT_TEAM_SUGGESTIONS = ["Program", "Publicity", "Logistics", "Finance", "Design", "Content", "Registration", "Industry Relations", "Hospitality"] as const;

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  technical_session: "Technical session",
  workshop: "Workshop",
  industry_visit: "Industry visit",
  competition: "Competition",
  webinar: "Webinar",
  outreach: "Outreach",
  social: "Social",
  other: "Other",
};

export const EVENT_TYPE_COLORS: Record<EventType, ChipColor> = {
  technical_session: "sky",
  workshop: "cyan",
  industry_visit: "orange",
  competition: "purple",
  webinar: "indigo",
  outreach: "mint",
  social: "yellow",
  other: "zinc",
};

export const EVENT_STATUS_ORDER: EventStatus[] = ["proposed", "approved", "planning", "scheduled", "completed", "reported", "cancelled"];

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  proposed: "Proposed",
  approved: "Approved",
  planning: "Planning",
  scheduled: "Scheduled",
  completed: "Completed",
  reported: "Reported",
  cancelled: "Cancelled",
};

export const EVENT_STATUS_COLORS: Record<EventStatus, ChipColor> = {
  proposed: "amber",
  approved: "sky",
  planning: "orange",
  scheduled: "indigo",
  completed: "mint",
  reported: "lime",
  cancelled: "rose",
};

// ---------- Volunteering ----------

/** Events a volunteer can still join: approved and not over yet. */
/** More hours than this on one event is most likely a slip of the finger, so it is never verified with one click. */
export const UNUSUAL_HOURS = 40;

export const OPEN_EVENT_STATUSES: EventStatus[] = ["approved", "planning", "scheduled"];
/** Events that are over, so they count as past experience and ask for feedback. */
export const DONE_EVENT_STATUSES: EventStatus[] = ["completed", "reported"];

/** Appreciation letters are prepared in about two weeks. The date is for the ExCom queue, not something the volunteer picks. */
export const SERVICE_LETTER_DELIVERY_DAYS = 14;

/** Skill tags a volunteer picks in the post-event feedback. */
export const SKILLS = [
  "Event Planning",
  "Project Management",
  "Leadership",
  "Public Speaking",
  "Graphic Design",
  "Content Writing",
  "Social Media Marketing",
  "Photography",
  "Videography",
  "Logistics",
  "Budgeting & Finance",
  "Sponsorship & Outreach",
  "Web Development",
  "Workshop Facilitation",
  "Team Coordination",
  "Problem Solving",
  "Time Management",
  "Networking",
  "Documentation",
  "Hosting & Compering",
] as const;

/** What a volunteer does on an event, offered as quick picks. Any text is accepted. */
export const OC_ROLES = ["Volunteer", "Coordinator", "Designer", "Photographer", "Registration desk", "Usher", "Compere"] as const;

export const OC_STATUS_LABELS: Record<OcStatus, string> = {
  invited: "Invited",
  requested: "Asked to join",
  registered: "Registered",
};
export const OC_STATUS_COLORS: Record<OcStatus, ChipColor> = {
  invited: "amber",
  requested: "sky",
  registered: "mint",
};

export const SERVICE_LETTER_STATUS_ORDER: ServiceLetterStatus[] = ["pending", "in_progress", "ready", "delivered", "rejected"];
export const SERVICE_LETTER_STATUS_LABELS: Record<ServiceLetterStatus, string> = {
  pending: "Pending",
  in_progress: "In progress",
  ready: "Ready to collect",
  delivered: "Delivered",
  rejected: "Rejected",
};
export const SERVICE_LETTER_STATUS_COLORS: Record<ServiceLetterStatus, ChipColor> = {
  pending: "amber",
  in_progress: "sky",
  ready: "mint",
  delivered: "lime",
  rejected: "rose",
};

export const LEADERSHIP_POLL_LABELS: Record<LeadershipPoll, string> = {
  not_ready: "Not ready yet",
  team_lead: "Ready to lead a team",
  event_chair: "Ready to chair an event",
};

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

/** "March 2026", or the branch year ("2026/27") for a yearly award. `startMonth` is the branch's yearStartMonth. */
export function awardPeriod(month: number | null, year: number, startMonth: number) {
  if (month && MONTHS[month - 1]) return `${MONTHS[month - 1]} ${year}`;
  return startMonth === 1 ? String(year) : `${year}/${String((year + 1) % 100).padStart(2, "0")}`;
}

/** The yearly awards anyone in the branch can nominate someone for. */
export const AWARD_CATEGORIES = [
  { key: "volunteer", title: "Volunteer of the Year", for: "The volunteer who gave the most to the branch's events this year." },
  { key: "oc_member", title: "OC Member of the Year", for: "Someone on an organising committee everyone could count on." },
  { key: "leader", title: "Outstanding Leader", for: "A chair or team lead who brought out the best in their team." },
  { key: "newcomer", title: "Emerging Volunteer", for: "Someone in their first year with the branch who already stands out." },
] as const;

/** What an appreciation letter is for. It goes in the letter, so the reader knows why they have it. */
export const LETTER_PURPOSES = ["General record", "Higher education", "Employment or internship", "Scholarship", "IEEE award nomination"] as const;

/** Boxes the committee ticks itself while closing an event. The report and the hours are checked by Pilott. */
export const CLOSEOUT_ITEMS = [
  { key: "attendance", label: "Attendance list saved" },
  { key: "budget", label: "Receipts and budget settled" },
  { key: "certificates", label: "Certificates given out" },
  { key: "post", label: "Photos and thank-you post shared" },
  { key: "vtools", label: "Reported on IEEE vTools" },
  { key: "counselor", label: "Branch Counselor signed off" },
] as const;

export const TASK_STATUS_ORDER: TaskStatus[] = ["todo", "in_progress", "done"];
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "Doing",
  done: "Done",
};
export const TASK_STATUS_COLORS: Record<TaskStatus, ChipColor> = {
  todo: "zinc",
  in_progress: "sky",
  done: "mint",
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = { low: "Low", medium: "Normal", high: "High" };
export const TASK_PRIORITY_COLORS: Record<TaskPriority, ChipColor> = { low: "zinc", medium: "sand", high: "rose" };

export const MEMBERSHIP_STATUS_LABELS: Record<MembershipStatus, string> = {
  active: "Paid",
  arrears: "Unpaid",
  inactive: "Inactive",
  unknown: "Unknown",
};
export const MEMBERSHIP_STATUS_COLORS: Record<MembershipStatus, ChipColor> = {
  active: "mint",
  arrears: "amber",
  inactive: "rose",
  unknown: "zinc",
};

/**
 * IEEE society / group membership codes as they appear in SAMIEEE "Detailed View" exports
 * (Active Society List, Special Interest Group List). Keyed by the letters between MEM and the digits.
 */
export const SOCIETY_CODES: Record<string, { name: string; short: string }> = {
  IA: { name: "Industry Applications Society", short: "IAS" },
  RA: { name: "Robotics and Automation Society", short: "RAS" },
  C: { name: "Computer Society", short: "CS" },
  COM: { name: "Communications Society", short: "ComSoc" },
  PE: { name: "Power and Energy Society", short: "PES" },
  EMB: { name: "Engineering in Medicine and Biology Society", short: "EMBS" },
  TEM: { name: "Technology and Engineering Management Society", short: "TEMS" },
  GRS: { name: "Geoscience and Remote Sensing Society", short: "GRSS" },
  VT: { name: "Vehicular Technology Society", short: "VTS" },
  ED: { name: "Education Society", short: "EdSoc" },
  IE: { name: "Industrial Electronics Society", short: "IES" },
  SP: { name: "Signal Processing Society", short: "SPS" },
  CIS: { name: "Computational Intelligence Society", short: "CIS" },
  PEL: { name: "Power Electronics Society", short: "PELS" },
  AES: { name: "Aerospace and Electronic Systems Society", short: "AESS" },
  CAS: { name: "Circuits and Systems Society", short: "CAS" },
  IM: { name: "Instrumentation and Measurement Society", short: "IMS" },
  MTT: { name: "Microwave Theory and Technology Society", short: "MTT-S" },
  AP: { name: "Antennas and Propagation Society", short: "APS" },
  SMC: { name: "Systems, Man, and Cybernetics Society", short: "SMC" },
  CT: { name: "Consumer Technology Society", short: "CTSoc" },
  IT: { name: "Information Theory Society", short: "ITSoc" },
  PHO: { name: "Photonics Society", short: "Photonics" },
  OE: { name: "Oceanic Engineering Society", short: "OES" },
  SSC: { name: "Solid-State Circuits Society", short: "SSCS" },
  BT: { name: "Broadcast Technology Society", short: "BTS" },
  EMC: { name: "Electromagnetic Compatibility Society", short: "EMC" },
  R: { name: "Reliability Society", short: "RS" },
  NPS: { name: "Nuclear and Plasma Sciences Society", short: "NPSS" },
  MAG: { name: "Magnetics Society", short: "MAG" },
  DEI: { name: "Dielectrics and Electrical Insulation Society", short: "DEIS" },
  UFFC: { name: "Ultrasonics, Ferroelectrics, and Frequency Control Society", short: "UFFC" },
  CS: { name: "Control Systems Society", short: "CSS" },
  ITS: { name: "Intelligent Transportation Systems Society", short: "ITSS" },
  PSE: { name: "Product Safety Engineering Society", short: "PSES" },
  SIT: { name: "Society on Social Implications of Technology", short: "SSIT" },
  PC: { name: "Professional Communication Society", short: "PCS" },
  WIE: { name: "Women in Engineering", short: "WIE" },
  SIGHT: { name: "SIGHT", short: "SIGHT" },
  YP: { name: "Young Professionals", short: "YP" },
};

/** "MEMIA034, MEMWIE050" → "Industry Applications Society, Women in Engineering". Unknown tokens are kept. */
export function translateSocieties(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const out: string[] = [];
  for (const token of raw.split(/[,;|]/)) {
    const t = token.trim();
    if (!t) continue;
    const m = t.toUpperCase().match(/^MEM([A-Z]+)\d*$/);
    if (m && SOCIETY_CODES[m[1]]) {
      out.push(SOCIETY_CODES[m[1]].name);
      continue;
    }
    out.push(t);
  }
  return [...new Set(out)].join(", ") || null;
}

/** Short badge label for a society name (e.g. "Computer Society" → "CS"). */
export function societyShort(name: string) {
  const hit = Object.values(SOCIETY_CODES).find((s) => s.name.toLowerCase() === name.trim().toLowerCase());
  return hit?.short ?? name;
}

/** Short IEEE grade for dense tables: "Student Member" → "Student", "Graduate Student Member" → "Grad student". */
export function gradeShort(grade: string | null | undefined) {
  if (!grade) return null;
  const g = grade.trim();
  if (/^graduate student member$/i.test(g)) return "Grad student";
  const m = g.match(/^(.+?)\s+member$/i);
  return m ? m[1] : g;
}

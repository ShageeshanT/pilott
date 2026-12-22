/**
 * Org-style diagram of how a branch is organised inside Pilott: the Student Branch account at the
 * top, its ExCom, chapters with their own ExCom, an event with its organizing committee and teams,
 * and the tasks everything ends up as. Pure SVG drawn like a wiring sheet, hover-highlighted with CSS.
 * Coordinates are in a 960×520 viewBox so it scales with its container.
 */
import { BRANCH_LOGO, CHAPTER_LOGOS } from "@/lib/chapter-logos";

type Node = { id: string; x: number; y: number; w: number; label: string; sub?: string; kind: "root" | "excom" | "chapter" | "team" | "oc" | "event" | "task" };

const NODES: Node[] = [
  { id: "root", x: 480, y: 40, w: 240, label: "IEEE Student Branch of SLIIT", sub: "the branch account", kind: "root" },
  { id: "excom", x: 140, y: 140, w: 196, label: "SB ExCom", sub: "Chair, Vice Chair, Secretary…", kind: "excom" },
  { id: "wie", x: 345, y: 140, w: 96, label: "WIE", sub: "ExCom", kind: "chapter" },
  { id: "cs", x: 460, y: 140, w: 96, label: "CS", sub: "ExCom", kind: "chapter" },
  { id: "ras", x: 575, y: 140, w: 96, label: "RAS", sub: "ExCom", kind: "chapter" },
  { id: "ias", x: 690, y: 140, w: 96, label: "IAS", sub: "ExCom", kind: "chapter" },
  { id: "com", x: 830, y: 140, w: 130, label: "ComSoc", sub: "+ more chapters", kind: "chapter" },
  { id: "program", x: 90, y: 250, w: 130, label: "Program Team", sub: "lead + members", kind: "team" },
  { id: "publicity", x: 240, y: 250, w: 130, label: "Publicity Team", sub: "lead + members", kind: "team" },
  { id: "event", x: 575, y: 250, w: 214, label: "Intro to ROS 2 Workshop", sub: "an RAS event", kind: "event" },
  { id: "oc", x: 470, y: 355, w: 190, label: "Organizing committee", sub: "Chair, Vice Chair…", kind: "oc" },
  { id: "logistics", x: 690, y: 355, w: 120, label: "Logistics", sub: "lead + members", kind: "team" },
  { id: "design", x: 830, y: 355, w: 110, label: "Design", sub: "lead + members", kind: "team" },
  { id: "tasks", x: 480, y: 465, w: 200, label: "Tasks on the board", sub: "to do → doing → done", kind: "task" },
];

const EDGES: [string, string][] = [
  ["root", "excom"],
  ["root", "wie"],
  ["root", "cs"],
  ["root", "ras"],
  ["root", "ias"],
  ["root", "com"],
  ["excom", "program"],
  ["excom", "publicity"],
  ["ras", "event"],
  ["event", "oc"],
  ["event", "logistics"],
  ["event", "design"],
  ["oc", "tasks"],
  ["logistics", "tasks"],
  ["program", "tasks"],
];

// The logos sit on white in both looks, and so does the small text under them.
const ON_PLATE = "#5c5754";
const LOGOS: Record<string, string> = { root: BRANCH_LOGO.full.src, ...Object.fromEntries(Object.entries(CHAPTER_LOGOS).map(([code, l]) => [code, l.mark.src])) };

// Each kind of box takes its tint from the theme tokens, so the diagram reads in the dark and the light look.
const STYLE: Record<Node["kind"], { fill: string; stroke: string; text: string; sub: string }> = {
  root: { fill: "var(--color-plate)", stroke: "var(--color-line-strong)", text: ON_PLATE, sub: ON_PLATE },
  excom: { fill: "var(--color-chip-indigo-bg)", stroke: "var(--color-chip-indigo-bg)", text: "var(--color-chip-indigo-text)", sub: "var(--color-chip-indigo-text)" },
  chapter: { fill: "var(--color-plate)", stroke: "var(--color-line-strong)", text: ON_PLATE, sub: ON_PLATE },
  team: { fill: "var(--color-primary-bg)", stroke: "var(--color-primary-bg)", text: "var(--color-primary-text)", sub: "var(--color-primary-text)" },
  event: { fill: "var(--color-chip-orange-bg)", stroke: "var(--color-chip-orange-bg)", text: "var(--color-chip-orange-text)", sub: "var(--color-chip-orange-text)" },
  oc: { fill: "var(--color-chip-cyan-bg)", stroke: "var(--color-chip-cyan-bg)", text: "var(--color-chip-cyan-text)", sub: "var(--color-chip-cyan-text)" },
  task: { fill: "var(--color-primary)", stroke: "var(--color-primary)", text: "#fff", sub: "rgba(255,255,255,.8)" },
};

const H = 46;

function path(a: Node, b: Node) {
  const x1 = a.x;
  const y1 = a.y + H / 2;
  const x2 = b.x;
  const y2 = b.y - H / 2;
  const my = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
}

export function StructureDiagram() {
  const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));
  return (
    <div className="dot-grid scrollbar-thin overflow-x-auto rounded-[32px] bg-surface p-4 md:p-8">
      <svg viewBox="0 0 960 520" className="mx-auto h-auto w-full min-w-[640px] max-w-[980px]" role="img" aria-labelledby="structure-title">
        <title id="structure-title">How a branch is organised in Pilott: the Student Branch account, its ExCom and standing teams, chapters with their own ExCom, events with an organizing committee and teams, and tasks.</title>
        <g fill="none" stroke="var(--color-line-strong)" strokeWidth="1.6" strokeLinecap="round">
          {EDGES.map(([a, b]) => (
            <path key={`${a}-${b}`} d={path(byId[a], byId[b])} strokeDasharray={b === "tasks" || a === "event" ? "1 7" : undefined} className={a === "event" || b === "tasks" ? "animate-dash" : undefined} />
          ))}
        </g>
        {NODES.map((n) => {
          const s = STYLE[n.kind];
          const logo = LOGOS[n.kind === "chapter" ? n.label : n.id];
          return (
            <g key={n.id} transform={`translate(${n.x - n.w / 2} ${n.y - H / 2})`} className="transition-transform duration-300 ease-[var(--ease-glide)] [transform-box:fill-box] [transform-origin:center] hover:scale-[1.04]">
              <rect width={n.w} height={H} rx="14" fill={s.fill} stroke={s.stroke} strokeWidth="1.2" />
              {logo ? (
                <image href={logo} x={8} y={5} width={n.w - 16} height={24} />
              ) : (
                <text x={n.w / 2} y={19} textAnchor="middle" fontFamily="var(--font-sans)" fontWeight="600" fontSize={13} fill={s.text}>
                  {n.label}
                </text>
              )}
              {n.sub ? (
                <text x={n.w / 2} y={logo ? 40 : 35} textAnchor="middle" fontFamily="var(--font-sans)" fontWeight="500" fontSize={logo ? 9.5 : 10.5} fill={s.sub}>
                  {n.sub}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <div className="caption mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-ink-muted">
                <Legend color="bg-chip-indigo-text" label="SB ExCom" />
        <Legend color="bg-line-strong" label="Chapters, each with an ExCom" />
        <Legend color="bg-brand-orange" label="Events" />
        <Legend color="bg-brand-cyan" label="Organizing committee" />
        <Legend color="bg-primary-text" label="Teams (lead + members)" />
        <Legend color="bg-primary" label="Tasks" />
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`size-2 rounded-full ${color}`} /> {label}
    </span>
  );
}

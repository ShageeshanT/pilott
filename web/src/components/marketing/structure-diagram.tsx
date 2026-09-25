/**
 * Org-style diagram of how a branch is organised inside Pilott. Pure SVG, hover-highlighted with CSS.
 * Coordinates are in a 960×440 viewBox so it scales with its container.
 */
type Node = { id: string; x: number; y: number; w: number; label: string; sub?: string; kind: "root" | "excom" | "chapter" | "team" | "oc" | "event" | "task" };

const NODES: Node[] = [
  { id: "root", x: 480, y: 40, w: 220, label: "IEEE Student Branch of SLIIT", sub: "the workspace", kind: "root" },
  { id: "excom", x: 130, y: 150, w: 160, label: "ExCom", sub: "branch officers", kind: "excom" },
  { id: "wie", x: 330, y: 150, w: 90, label: "WIE", kind: "chapter" },
  { id: "cs", x: 440, y: 150, w: 90, label: "CS", kind: "chapter" },
  { id: "ras", x: 550, y: 150, w: 90, label: "RAS", kind: "chapter" },
  { id: "ias", x: 660, y: 150, w: 90, label: "IAS", kind: "chapter" },
  { id: "com", x: 790, y: 150, w: 120, label: "ComSoc", sub: "+ more", kind: "chapter" },
  { id: "program", x: 90, y: 265, w: 130, label: "Program Team", kind: "team" },
  { id: "publicity", x: 240, y: 265, w: 130, label: "Publicity Team", kind: "team" },
  { id: "finance", x: 390, y: 265, w: 120, label: "Finance Team", kind: "team" },
  { id: "event", x: 640, y: 265, w: 200, label: "Industry Visit: WSO2", sub: "an event", kind: "event" },
  { id: "oc", x: 640, y: 365, w: 200, label: "Organizing committee", sub: "auto-created team", kind: "oc" },
  { id: "tasks", x: 300, y: 375, w: 180, label: "Tasks on the board", sub: "to do → doing → done", kind: "task" },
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
  ["excom", "finance"],
  ["cs", "event"],
  ["event", "oc"],
  ["oc", "tasks"],
  ["program", "tasks"],
  ["finance", "tasks"],
];

const STYLE: Record<Node["kind"], { fill: string; stroke: string; text: string; sub: string }> = {
  root: { fill: "url(#g-cool)", stroke: "transparent", text: "#fff", sub: "rgba(255,255,255,.8)" },
  excom: { fill: "#e0e7ff", stroke: "#c7d2fe", text: "#3730a3", sub: "#6366f1" },
  chapter: { fill: "#ffffff", stroke: "#e7e9f0", text: "#0b0d12", sub: "#7b8194" },
  team: { fill: "#e6eeff", stroke: "#c7d7ff", text: "#0d43d9", sub: "#1a5cf5" },
  event: { fill: "#fff0e3", stroke: "#ffd9b8", text: "#b8500a", sub: "#ff7a1a" },
  oc: { fill: "#d9fbf7", stroke: "#a8f0e8", text: "#0b6e66", sub: "#1fb5a8" },
  task: { fill: "#0b0d12", stroke: "#0b0d12", text: "#fff", sub: "rgba(255,255,255,.7)" },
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
    <div className="dot-grid overflow-x-auto rounded-[1.75rem] border border-line bg-surface p-4 shadow-[var(--shadow-card)] md:p-6">
      <svg viewBox="0 0 960 440" className="mx-auto h-auto w-full min-w-[640px] max-w-[980px]" role="img" aria-labelledby="structure-title">
        <title id="structure-title">How a branch is organised in Pilott: branch, ExCom and chapters, teams, events with organizing committees, and tasks.</title>
        <defs>
          <linearGradient id="g-cool" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1a5cf5" />
            <stop offset="60%" stopColor="#2bb4ff" />
            <stop offset="100%" stopColor="#1fe0d3" />
          </linearGradient>
          <filter id="shadow" x="-20%" y="-20%" width="140%" height="160%">
            <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#101828" floodOpacity="0.10" />
          </filter>
        </defs>
        <g fill="none" stroke="#d5d9e3" strokeWidth="2" strokeLinecap="round">
          {EDGES.map(([a, b]) => (
            <path key={`${a}-${b}`} d={path(byId[a], byId[b])} strokeDasharray={b === "tasks" || a === "event" ? "5 7" : undefined} className={a === "event" || b === "tasks" ? "animate-dash" : undefined} />
          ))}
        </g>
        {NODES.map((n) => {
          const s = STYLE[n.kind];
          return (
            <g key={n.id} transform={`translate(${n.x - n.w / 2} ${n.y - H / 2})`} className="transition-transform duration-300 [transform-box:fill-box] [transform-origin:center] hover:scale-[1.04]" filter="url(#shadow)">
              <rect width={n.w} height={H} rx={n.kind === "root" ? 16 : 14} fill={s.fill} stroke={s.stroke} strokeWidth="1.5" />
              <text x={n.w / 2} y={n.sub ? 19 : 28} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize={n.kind === "root" ? 15 : 13.5} fill={s.text}>
                {n.label}
              </text>
              {n.sub ? (
                <text x={n.w / 2} y={35} textAnchor="middle" fontFamily="var(--font-sans)" fontWeight="600" fontSize="10.5" fill={s.sub}>
                  {n.sub}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[11px] font-semibold text-ink-muted">
        <Legend color="bg-brand-blue" label="Branch" />
        <Legend color="bg-indigo-300" label="ExCom" />
        <Legend color="bg-white ring-1 ring-line" label="Chapters & affinity groups" />
        <Legend color="bg-primary-ring" label="Standing teams" />
        <Legend color="bg-brand-orange" label="Events" />
        <Legend color="bg-brand-cyan" label="Organizing committees" />
        <Legend color="bg-ink" label="Tasks" />
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`size-2.5 rounded-full ${color}`} /> {label}
    </span>
  );
}

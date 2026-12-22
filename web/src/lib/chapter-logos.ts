/**
 * The official logos of the branch and its chapters, made from the branch's own RGB files.
 * `full` is the whole logo ("SLIIT IEEE Student Branch | RAS"). `mark` is only the society's part of
 * it, for places too small to read the rest. All are drawn for white, so they sit on `bg-plate`.
 */
type Picture = { src: string; width: number; height: number };
export type OfficialLogo = { alt: string; full: Picture; mark: Picture };

function logo(file: string, alt: string, full: [number, number], mark: [number, number]): OfficialLogo {
  return {
    alt,
    full: { src: `/logos/${file}.webp`, width: full[0], height: full[1] },
    mark: { src: `/logos/mark-${file}.webp`, width: mark[0], height: mark[1] },
  };
}

/** Keyed by catalog code. Chapters without one show their code or name instead. */
export const CHAPTER_LOGOS: Record<string, OfficialLogo> = {
  WIE: logo("wie", "IEEE Women in Engineering SLIIT Student Branch Affinity Group", [1250, 176], [145, 112]),
  CS: logo("cs", "IEEE Computer Society SLIIT Student Branch Chapter", [452, 220], [364, 112]),
  RAS: logo("ras", "IEEE Robotics and Automation Society SLIIT Student Branch Chapter", [919, 176], [304, 112]),
  PES: logo("pes", "IEEE Power and Energy Society SLIIT Student Branch Chapter", [791, 176], [160, 112]),
  IAS: logo("ias", "IEEE Industry Applications Society SLIIT Student Branch Chapter", [855, 176], [189, 112]),
  ComSoc: logo("comsoc", "IEEE Communications Society SLIIT Student Branch Chapter", [961, 176], [307, 112]),
  EMBS: logo("embs", "IEEE Engineering in Medicine and Biology Society SLIIT Student Branch Chapter", [639, 118], [207, 73]),
};

export const BRANCH_LOGO = logo("sb", "SLIIT IEEE Student Branch", [1193, 176], [108, 112]);

export function chapterLogo(code: string) {
  return CHAPTER_LOGOS[code] ?? null;
}

// Chapters can be renamed, so both the short code and the society's name are recognised.
const NAMES: [string, RegExp][] = [
  ["WIE", /\bwie\b|women in engineering/i],
  ["RAS", /\bras\b|robotics (and|&) automation/i],
  ["PES", /\bpes\b|power (and|&) energy/i],
  ["IAS", /\bias\b|industry applications/i],
  ["ComSoc", /\bcomsoc\b|communications society/i],
  ["EMBS", /\bembs\b|medicine (and|&) biology/i],
  ["CS", /\bcs\b|computer society/i],
];

/** The logo of a chapter known only by name ("IEEE CS Student Branch Chapter of SLIIT"). */
export function logoOfChapter(name: string) {
  const code = NAMES.find(([, pattern]) => pattern.test(name))?.[0];
  return code ? CHAPTER_LOGOS[code] : null;
}

/** The branch logo is SLIIT's own, so it never appears for another branch. */
export function hasBranchLogo(branchName: string) {
  return /\bsliit\b/i.test(branchName);
}

/** Real chapter / group logos for the SLIIT branch, keyed by catalog code. Others fall back to a code tile. */
export const CHAPTER_LOGOS: Record<string, { src: string; alt: string }> = {
  CS: { src: "/logos/cs.png", alt: "IEEE Computer Society SLIIT Student Branch Chapter" },
  RAS: { src: "/logos/ras.png", alt: "IEEE Robotics and Automation Society SLIIT Student Branch Chapter" },
  WIE: { src: "/logos/wie.png", alt: "IEEE Women in Engineering SLIIT Affinity Group" },
  EMBS: { src: "/logos/embs.png", alt: "IEEE EMBS SLIIT Student Branch Chapter" },
  PES: { src: "/logos/pes.png", alt: "IEEE Power and Energy Society SLIIT Student Branch Chapter" },
  IAS: { src: "/logos/ias.png", alt: "IEEE Industry Applications Society SLIIT Student Branch Chapter" },
};

export const BRANCH_LOGO = { src: "/logos/sb.png", alt: "SLIIT IEEE Student Branch" };

export function chapterLogo(code: string) {
  return CHAPTER_LOGOS[code] ?? null;
}

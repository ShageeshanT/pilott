import type { ChapterKind } from "../schema";

export type CatalogSeed = {
  code: string;
  name: string;
  kind: ChapterKind;
  commonInLk: boolean;
  sortOrder: number;
  description?: string;
};

// Ordered by how often each appears across IEEE Sri Lanka Section student branches
// (Section reports 2023/2024, ieeewie.lk, branch sites). Common ones surface first in the UI.
export const CHAPTER_CATALOG: CatalogSeed[] = [
  { code: "WIE", name: "Women in Engineering", kind: "affinity", commonInLk: true, sortOrder: 1, description: "Affinity group present at nearly every Sri Lankan student branch." },
  { code: "CS", name: "Computer Society", kind: "society", commonInLk: true, sortOrder: 2 },
  { code: "PES", name: "Power and Energy Society", kind: "society", commonInLk: true, sortOrder: 3 },
  { code: "IAS", name: "Industry Applications Society", kind: "society", commonInLk: true, sortOrder: 4 },
  { code: "RAS", name: "Robotics and Automation Society", kind: "society", commonInLk: true, sortOrder: 5 },
  { code: "EMBS", name: "Engineering in Medicine and Biology Society", kind: "society", commonInLk: true, sortOrder: 6 },
  { code: "ComSoc", name: "Communications Society", kind: "society", commonInLk: true, sortOrder: 7 },
  { code: "IES", name: "Industrial Electronics Society", kind: "society", commonInLk: true, sortOrder: 8 },
  { code: "SPS", name: "Signal Processing Society", kind: "society", commonInLk: true, sortOrder: 9 },
  { code: "CIS", name: "Computational Intelligence Society", kind: "society", commonInLk: true, sortOrder: 10 },
  { code: "MTT-S", name: "Microwave Theory and Technology Society", kind: "society", commonInLk: true, sortOrder: 11 },
  { code: "GRSS", name: "Geoscience and Remote Sensing Society", kind: "society", commonInLk: true, sortOrder: 12 },
  { code: "PCS", name: "Professional Communication Society", kind: "society", commonInLk: true, sortOrder: 13 },
  { code: "SIGHT", name: "SIGHT (Special Interest Group on Humanitarian Technology)", kind: "sight", commonInLk: true, sortOrder: 14 },
  { code: "PELS", name: "Power Electronics Society", kind: "society", commonInLk: false, sortOrder: 20 },
  { code: "CAS", name: "Circuits and Systems Society", kind: "society", commonInLk: false, sortOrder: 21 },
  { code: "AESS", name: "Aerospace and Electronic Systems Society", kind: "society", commonInLk: false, sortOrder: 22 },
  { code: "Sensors", name: "Sensors Council", kind: "council", commonInLk: false, sortOrder: 23 },
  { code: "IMS", name: "Instrumentation and Measurement Society", kind: "society", commonInLk: false, sortOrder: 24 },
  { code: "SSIT", name: "Society on Social Implications of Technology", kind: "society", commonInLk: false, sortOrder: 25 },
  { code: "EdSoc", name: "Education Society", kind: "society", commonInLk: false, sortOrder: 26 },
  { code: "Photonics", name: "Photonics Society", kind: "society", commonInLk: false, sortOrder: 27 },
  { code: "TEMS", name: "Technology and Engineering Management Society", kind: "society", commonInLk: false, sortOrder: 28 },
  { code: "CSS", name: "Control Systems Society", kind: "society", commonInLk: false, sortOrder: 29 },
  { code: "VTS", name: "Vehicular Technology Society", kind: "society", commonInLk: false, sortOrder: 30 },
  { code: "APS", name: "Antennas and Propagation Society", kind: "society", commonInLk: false, sortOrder: 31 },
  { code: "EDS", name: "Electron Devices Society", kind: "society", commonInLk: false, sortOrder: 32 },
  { code: "ITSS", name: "Intelligent Transportation Systems Society", kind: "society", commonInLk: false, sortOrder: 33 },
  { code: "SMC", name: "Systems, Man, and Cybernetics Society", kind: "society", commonInLk: false, sortOrder: 34 },
  { code: "CTSoc", name: "Consumer Technology Society", kind: "society", commonInLk: false, sortOrder: 35 },
  { code: "ITSoc", name: "Information Theory Society", kind: "society", commonInLk: false, sortOrder: 36 },
  { code: "OES", name: "Oceanic Engineering Society", kind: "society", commonInLk: false, sortOrder: 37 },
  { code: "EMC", name: "Electromagnetic Compatibility Society", kind: "society", commonInLk: false, sortOrder: 38 },
  { code: "RS", name: "Reliability Society", kind: "society", commonInLk: false, sortOrder: 39 },
  { code: "NPSS", name: "Nuclear and Plasma Sciences Society", kind: "society", commonInLk: false, sortOrder: 40 },
  { code: "BTS", name: "Broadcast Technology Society", kind: "society", commonInLk: false, sortOrder: 41 },
  { code: "MAG", name: "Magnetics Society", kind: "society", commonInLk: false, sortOrder: 42 },
  { code: "SSCS", name: "Solid-State Circuits Society", kind: "society", commonInLk: false, sortOrder: 43 },
  { code: "EPS", name: "Electronics Packaging Society", kind: "society", commonInLk: false, sortOrder: 44 },
  { code: "DEIS", name: "Dielectrics and Electrical Insulation Society", kind: "society", commonInLk: false, sortOrder: 45 },
  { code: "UFFC", name: "Ultrasonics, Ferroelectrics, and Frequency Control Society", kind: "society", commonInLk: false, sortOrder: 46 },
  { code: "PSES", name: "Product Safety Engineering Society", kind: "society", commonInLk: false, sortOrder: 47 },
  { code: "NTC", name: "Nanotechnology Council", kind: "council", commonInLk: false, sortOrder: 48 },
  { code: "SYSC", name: "Systems Council", kind: "council", commonInLk: false, sortOrder: 49 },
  { code: "YP", name: "Young Professionals", kind: "affinity", commonInLk: false, sortOrder: 50, description: "Usually a Section-level group in Sri Lanka." },
];

export function chapterDisplayName(entry: { code: string; name: string; kind: ChapterKind }, university: string | null) {
  const of = university ? ` of ${university}` : "";
  switch (entry.kind) {
    case "affinity":
      return `IEEE ${entry.code === "WIE" ? "WIE" : entry.name} Student Branch Affinity Group${of}`;
    case "sight":
      return `IEEE SIGHT Affinity Group${of}`;
    default:
      return `IEEE ${entry.code} Student Branch Chapter${of}`;
  }
}

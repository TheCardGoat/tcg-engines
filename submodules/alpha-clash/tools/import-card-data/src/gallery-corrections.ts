import type { Face } from "./review.ts";

// Printed characteristics verified against sourceUrl. Appendix B corrects
// ST5-003 and Appendix C lists ST4-002 as Affliction Giver. A change to a
// reviewed field must match the correction exactly, or return to review.
type Correction = Partial<
  Pick<
    Face,
    | "attack"
    | "defense"
    | "health"
    | "cost"
    | "pips"
    | "subtype"
    | "type"
    | "name"
    | "planet"
    | "color"
    | "affiliation"
  >
>;
const changes: readonly (readonly [string, number, string, Correction, Correction])[] = [
  ["AC4-T02", 1071, "Nova", { type: null }, { type: "Token" }],
  [
    "AC6-040",
    1420,
    "Cadavros, Prophet of Despair",
    { attack: null, defense: null },
    { attack: "0", defense: "1" },
  ],
  [
    "AC6-058",
    1441,
    "Harmonisworn, Unstoppable Legion",
    { attack: null, defense: null },
    { attack: "2", defense: "2" },
  ],
  [
    "AC6-110",
    1499,
    "Alpha Aster, Master Artificer",
    { attack: null, defense: null },
    { attack: "2", defense: "2" },
  ],
  [
    "AC6-136",
    1527,
    "Sinai, the Protector",
    { attack: null, defense: null, health: null },
    { attack: "0", defense: "1", health: "20" },
  ],
  [
    "AC7-044",
    1674,
    "Avarice's Allies",
    { attack: null, defense: null },
    { attack: "1", defense: "1" },
  ],
  [
    "AC7-045",
    1675,
    "Avarice, Grasping Greed",
    { attack: null, defense: null },
    { attack: "5", defense: "4" },
  ],
  [
    "AC7-046",
    1676,
    "Syndicate Device",
    { type: "Weapon", subtype: null },
    { type: "Accessory", subtype: "Weapon" },
  ],
  ["AC7-203", 1629, "Scarab of Eternity", { type: "Clash" }, { type: "Accessory" }],
  ["AC7-204", 1828, "Catalytic Fragment", { color: null }, { color: "Red" }],
  [
    "AC7-206",
    1830,
    "Exhausting Efforts",
    { type: "Basic", subtype: "Action" },
    { type: "Action", subtype: "Basic" },
  ],
  ["AC8-074", 2038, "The Trials Chamber", { pips: "WWW" }, { pips: "WW" }],
  ["AC8-146", 2116, "City of Primm", { pips: "RR" }, { pips: "R" }],
  [
    "ST4-002",
    559,
    "Pestilence, Afflicition Giver",
    { pips: "⯁⯁", name: "Pestilence, Afflicition Giver" },
    { pips: "GG", name: "Pestilence, Affliction Giver" },
  ],
  ["ST4-003", 560, "Pestilence, Harbinger of Desolation", { pips: "⯁⯁" }, { pips: "GG" }],
  ["ST4-004", 561, "Pestilence, Pandemic Warden", { pips: "⯁⯁" }, { pips: "GG" }],
  ["ST4-005", 562, "Pestilence, the Virulent", { pips: "⯁" }, { pips: "G" }],
  [
    "ST4-007",
    564,
    "Fire Javelin",
    { pips: "⯁", subtype: null },
    { pips: "R", subtype: "Contender Weapon" },
  ],
  [
    "ST4-008",
    565,
    "Gravity Javelin",
    { pips: "⯁", subtype: null },
    { pips: "R", subtype: "Contender Weapon" },
  ],
  ["ST4-009", 566, "War, Harbinger of Madness", { pips: "⯁⯁" }, { pips: "RR" }],
  ["ST4-010", 567, "War, Turmoil Tyrant", { pips: "⯁⯁" }, { pips: "RR" }],
  [
    "ST5-003",
    1306,
    "Avenging Guy, Trying to Help",
    { attack: null, defense: null, pips: null, affiliation: "None", planet: null },
    { attack: "3", defense: "1", pips: "G", affiliation: "Rogue", planet: "Earth" },
  ],
  ["VTD1-002", 1912, "Jumping into Action", { cost: null, pips: null }, { cost: "1", pips: "B" }],
];
export function checkedCharacteristics(face: Face): Face {
  const match = changes.find(([collector]) => collector === face.collector);
  if (!match) return face;
  const [collector, id, name, from, to] = match;
  const same = (values: Correction) =>
    Object.entries(values).every(([key, v]) =>
      Object.entries(face).some(([field, value]) => field === key && value === v),
    );
  if (
    face.galleryId !== id ||
    !face.sourceUrl.endsWith("/" + collector + ".webp") ||
    (face.name !== name && face.name !== to.name) ||
    (!same(from) && !same(to))
  )
    throw new Error("Review printed characteristics for " + collector);
  return { ...face, ...to };
}

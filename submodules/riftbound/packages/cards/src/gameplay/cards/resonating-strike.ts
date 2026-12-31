import type { CanonicalCardDefinition } from "../definition.ts";

/** Resonating Strike */
export const card: CanonicalCardDefinition = {
  id: "ven-034-166",
  printings: ["ven-034-166"],
  behavior: {
    timing: "reaction",
    keywords: { hidden: 1 },
    targets: [
      { kind: "battlefield", relation: "friendly" },
      { kind: "unit", relation: "friendly", differentLocationFrom: 0 },
    ],
    effects: [
      { type: "moveToBattlefield", to: { target: 1 }, battlefieldTarget: 0, mightBonus: 2 },
    ],
  },
};

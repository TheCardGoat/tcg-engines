import type { CanonicalCardDefinition } from "../definition.ts";

/** Moonfall */
export const card: CanonicalCardDefinition = {
  id: "unl-198-219",
  printings: ["unl-198-219"],
  behavior: {
    timing: "action",
    targets: [
      { kind: "battlefield", occupiedBy: "friendly" },
      { kind: "unit", relation: "enemy", min: 0, max: 1 },
    ],
    effects: [
      { type: "moveToBattlefield", to: { target: 1 }, battlefieldTarget: 0 },
      { type: "modify", to: { atBattlefield: 0, relation: "enemy" }, amount: -2 },
    ],
  },
};

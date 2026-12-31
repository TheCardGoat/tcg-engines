import type { CanonicalCardDefinition } from "../definition.ts";

/** Ntofo Strikes */
export const card: CanonicalCardDefinition = {
  id: "rad-148-167",
  printings: ["rad-148-167"],
  behavior: {
    timing: "action",
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "unit", relation: "enemy" },
    ],
    effects: [
      { type: "keyword", keyword: "shield", amount: 2, to: { target: 0 } },
      { type: "damage", amount: { keyword: "shield", of: { target: 0 } }, to: { target: 1 } },
    ],
  },
};

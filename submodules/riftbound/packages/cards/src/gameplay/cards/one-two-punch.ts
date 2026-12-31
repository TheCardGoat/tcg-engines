import type { CanonicalCardDefinition } from "../definition.ts";

/** One-Two Punch */
export const card: CanonicalCardDefinition = {
  id: "rad-121-167",
  printings: ["rad-121-167"],
  behavior: {
    timing: "action",
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "unit", relation: "enemy" },
    ],
    effects: [
      { type: "buff", to: { target: 0 } },
      { type: "stun", to: { target: 1 } },
    ],
  },
};

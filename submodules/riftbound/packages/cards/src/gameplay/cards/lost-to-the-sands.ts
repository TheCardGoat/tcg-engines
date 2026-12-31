import type { CanonicalCardDefinition } from "../definition.ts";

/** Lost to the Sands */
export const card: CanonicalCardDefinition = {
  id: "rad-013-167",
  printings: ["rad-013-167"],
  behavior: {
    timing: "action",
    effects: [],
    modes: [
      {
        label: "Deal 4 to a unit at a battlefield",
        targets: [{ kind: "unit", battlefield: true }],
        effects: [{ type: "damage", amount: 4, to: { target: 0 } }],
      },
      {
        label: "Kill a gear",
        targets: [{ kind: "gear" }],
        effects: [{ type: "kill", to: { target: 0 } }],
      },
    ],
  },
};

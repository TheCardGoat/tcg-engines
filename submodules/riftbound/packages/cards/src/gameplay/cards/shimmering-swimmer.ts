import type { CanonicalCardDefinition } from "../definition.ts";

/** Shimmering Swimmer */
export const card: CanonicalCardDefinition = {
  id: "rad-014-167",
  printings: ["rad-014-167"],
  behavior: {
    effects: [],
    cardCosts: [{ type: "kill", amount: 1, kinds: ["unit", "gear"], optional: true }],
    triggers: [
      {
        event: "play",
        requiresAdditionalCost: true,
        targets: [{ kind: "unit" }],
        effects: [{ type: "damage", amount: 2, to: { target: 0 } }],
      },
    ],
  },
};

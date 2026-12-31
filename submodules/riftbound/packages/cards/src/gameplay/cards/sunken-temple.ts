import type { CanonicalCardDefinition } from "../definition.ts";

/** Sunken Temple */
export const card: CanonicalCardDefinition = {
  id: "sfd-218-221",
  printings: ["sfd-218-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        condition: { controlledCount: { kind: "unit", minimum: 1, minMight: 5, here: true } },
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};

import type { CanonicalCardDefinition } from "../definition.ts";

/** Sivir, Ambitious */
export const card: CanonicalCardDefinition = {
  id: "sfd-120-221",
  printings: ["sfd-120-221", "sfd-120a-221"],
  behavior: {
    effects: [],
    keywords: { deflect: 2 },
    triggers: [
      {
        event: "conquer",
        condition: "attackExcessFive",
        optional: true,
        targets: [{ kind: "unit", relation: "enemy" }],
        effects: [{ type: "damage", amount: { excessCombatDamage: true }, to: { target: 0 } }],
      },
    ],
  },
};

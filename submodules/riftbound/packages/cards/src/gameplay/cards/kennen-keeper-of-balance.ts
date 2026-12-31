import type { CanonicalCardDefinition } from "../definition.ts";

/** Kennen, Keeper of Balance */
export const card: CanonicalCardDefinition = {
  id: "ven-135-166",
  printings: ["ven-135-166", "ven-135a-166"],
  behavior: {
    effects: [],
    keywords: { hidden: 1 },
    conditionalMight: [{ condition: "enemyStunnedUnitHere", amount: 2 }],
    triggers: (["play", "attack"] as const).map((event) => ({
      event,
      optional: true,
      cost: { energy: 2, power: 0, domains: [] },
      targets: [{ kind: "unit" }],
      effects: [{ type: "stun", to: { target: 0 } }],
    })),
  },
};

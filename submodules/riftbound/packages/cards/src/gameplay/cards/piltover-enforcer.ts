import type { CanonicalCardDefinition } from "../definition.ts";

/** Piltover Enforcer */
export const card: CanonicalCardDefinition = {
  id: "unl-187-219",
  printings: ["unl-187-219", "unl-229-219", "unl-229-star-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        scope: "friendly",
        condition: { minimumExcessCombatDamage: 3 },
        optional: true,
        exhaust: true,
        targets: [{ kind: "unit" }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
  },
};

import type { CanonicalCardDefinition } from "../definition.ts";

/** Hungry Wolf */
export const card: CanonicalCardDefinition = {
  id: "ven-125-166",
  printings: ["ven-125-166"],
  behavior: {
    effects: [],
    activated: [
      {
        cost: { energy: 0, power: 1, domains: ["order"] },
        condition: "chosenEnemyUnit",
        oncePerTurn: true,
        effects: [
          { type: "ready", to: "self" },
          { type: "modify", to: "self", amount: 1 },
        ],
      },
    ],
  },
};

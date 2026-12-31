import type { CanonicalCardDefinition } from "../definition.ts";

/** Gravity Field */
export const card: CanonicalCardDefinition = {
  id: "rad-062-167",
  printings: ["rad-062-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1 },
    enemyMoveHereCost: { energy: 1, power: 1, domains: [] },
    triggers: [{ event: "death", deathknell: true, effects: [{ type: "draw", amount: 1 }] }],
  },
};

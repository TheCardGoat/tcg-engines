import type { CanonicalCardDefinition } from "../definition.ts";

/** Maduli the Gatekeeper */
export const card: CanonicalCardDefinition = {
  id: "unl-144-219",
  printings: ["unl-144-219"],
  behavior: {
    effects: [],
    cannotReady: true,
    activated: [
      {
        cost: { energy: 0, power: 1, domains: ["chaos"] },
        effects: [
          {
            type: "move",
            to: "self",
            choice: 0,
            restriction: "occupiedEnemyBattlefield",
            ifMightGreaterThanEnemies: true,
          },
        ],
      },
    ],
  },
};

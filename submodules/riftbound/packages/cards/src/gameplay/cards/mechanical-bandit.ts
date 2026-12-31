import type { CanonicalCardDefinition } from "../definition.ts";

/** Mechanical Bandit */
export const card: CanonicalCardDefinition = {
  id: "rad-111-167",
  printings: ["rad-111-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "begin",
        effects: [
          { type: "inspectDeck", amount: 1, reveal: true, remainder: "banditOwn" },
          {
            type: "inspectDeck",
            amount: 1,
            reveal: true,
            player: "opponent",
            remainder: "banditEnemy",
          },
          { type: "remember", key: "banditOwnEnergy", from: { selected: "banditOwn" } },
          { type: "remember", key: "banditEnemyEnergy", from: { selected: "banditEnemy" } },
          {
            type: "ifRemembered",
            key: "banditOwnEnergy",
            lowestEnergyAmong: ["banditEnemyEnergy"],
            effects: [{ type: "drawCards", to: { selected: "banditOwn" } }],
          },
          { type: "recycleCards", to: { selected: "banditOwn" } },
          { type: "recycleCards", to: { selected: "banditEnemy" }, player: "opponent" },
        ],
      },
    ],
  },
};

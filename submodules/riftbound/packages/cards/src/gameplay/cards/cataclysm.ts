import type { CanonicalCardDefinition } from "../definition.ts";

/** Cataclysm */
export const card: CanonicalCardDefinition = {
  id: "rad-084-167",
  printings: ["rad-084-167"],
  behavior: {
    targets: [{ kind: "unit", relation: "friendly" }],
    effects: [
      { type: "forbidPlay", player: "opponent", spellsOnly: true },
      { type: "move", to: { target: 0 }, choice: 0, restriction: "occupiedEnemyBattlefield" },
    ],
  },
};

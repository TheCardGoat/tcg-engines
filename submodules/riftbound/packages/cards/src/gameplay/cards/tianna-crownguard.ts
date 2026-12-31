import type { CanonicalCardDefinition } from "../definition.ts";

/** Tianna Crownguard */
export const card: CanonicalCardDefinition = {
  id: "sfd-060-221",
  printings: ["sfd-060-221"],
  // Official Spiritforged errata: prevents gaining points, not holding/conquering.
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    passive: "forbidEnemyPointsAtBattlefield",
  },
};

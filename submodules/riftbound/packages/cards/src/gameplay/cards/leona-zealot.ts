import type { CanonicalCardDefinition } from "../definition.ts";

/** Leona, Zealot */
export const card: CanonicalCardDefinition = {
  id: "ogn-079-298",
  printings: ["ogn-079-298", "ogn-079a-298"],
  behavior: {
    effects: [],
    entersReadyIf: "enemyNearVictory",
    passive: "stunnedEnemiesHereMinusEight",
  },
};

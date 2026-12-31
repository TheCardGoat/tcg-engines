import type { CanonicalCardDefinition } from "../definition.ts";

/** Fallen Feline */
export const card: CanonicalCardDefinition = {
  id: "ven-132-166",
  printings: ["ven-132-166"],
  behavior: {
    effects: [],
    triggers: [{ event: "play", effects: [{ type: "nameSpell" }] }],
    forbidNamedEnemySpellAtBattlefield: true,
  },
};

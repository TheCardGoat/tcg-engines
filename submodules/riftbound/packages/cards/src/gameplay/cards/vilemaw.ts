import type { CanonicalCardDefinition } from "../definition.ts";

/** Vilemaw */
export const card: CanonicalCardDefinition = {
  id: "unl-060-219",
  printings: ["unl-060-219", "unl-060a-219"],
  behavior: {
    effects: [],
    keywords: { ambush: 1 },
    suppressWeakerEnemyCombatDamage: true,
    triggers: [{ event: "hold", effects: [{ type: "draw", amount: 1 }] }],
  },
};

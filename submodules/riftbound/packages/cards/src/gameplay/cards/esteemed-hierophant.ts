import type { CanonicalCardDefinition } from "../definition.ts";

/** Esteemed Hierophant */
export const card: CanonicalCardDefinition = {
  id: "ven-025-166",
  printings: ["ven-025-166"],
  behavior: {
    effects: [],
    enemyEffectDamagePrevention: { controlledCount: { kind: "rune", minimum: 7 } },
  },
};

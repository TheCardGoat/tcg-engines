import type { CanonicalCardDefinition } from "../definition.ts";
import { conscript } from "../unleashed-helpers.ts";

/** Conscription */
export const card: CanonicalCardDefinition = {
  id: "unl-140-219",
  printings: ["unl-140-219"],
  behavior: {
    additionalXpCost: { amount: 5 },
    targets: [{ kind: "unit", relation: "enemy", battlefield: true, maxMight: 3 }],
    effects: conscript,
    additionalCostAbility: {
      targets: [{ kind: "unit", relation: "enemy", battlefield: true }],
      effects: conscript,
    },
  },
};

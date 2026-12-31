import type { CanonicalCardDefinition } from "../definition.ts";

/** Monch */
export const card: CanonicalCardDefinition = {
  id: "unl-035-219",
  printings: ["unl-035-219"],
  behavior: {
    effects: [],
    conditionalEnergyDiscounts: [{ condition: "enemyStunnedUnit", amount: 2 }],
    entersReadyIf: "enemyStunnedUnit",
  },
};

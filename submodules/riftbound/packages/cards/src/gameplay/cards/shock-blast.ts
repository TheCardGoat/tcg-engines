import type { CanonicalCardDefinition } from "../definition.ts";

/** Shock Blast */
export const card: CanonicalCardDefinition = {
  id: "ven-059-166",
  printings: ["ven-059-166"],
  behavior: {
    timing: "action",
    conditionalEnergyDiscounts: [
      { condition: { controlledCount: { empowered: true, minimum: 1 } }, amount: 2 },
    ],
    targets: [{ kind: "unit", battlefield: true }],
    effects: [{ type: "damage", to: { target: 0 }, amount: 4 }],
  },
};

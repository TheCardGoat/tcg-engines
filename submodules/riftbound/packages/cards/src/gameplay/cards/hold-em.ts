import type { CanonicalCardDefinition } from "../definition.ts";

/** Hold 'Em */
export const card: CanonicalCardDefinition = {
  id: "rad-070-167",
  printings: ["rad-070-167"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit" }],
    conditionalEnergyDiscounts: [{ condition: "unitOrGearPlayedToBattlefield", amount: 2 }],
    effects: [{ type: "modify", to: { target: 0 }, amount: 3 }],
  },
};

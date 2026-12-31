import type { CanonicalCardDefinition } from "../definition.ts";

/** Undying Loyalty */
export const card: CanonicalCardDefinition = {
  id: "unl-168-219",
  printings: ["unl-168-219"],
  behavior: {
    targets: [{ kind: "unit", zone: "trash", owner: "self", maxEnergy: 2, maxPower: 1 }],
    chosenTagEnergyDiscount: { tags: ["Bird", "Cat", "Dog", "Poro"], amount: 2 },
    effects: [{ type: "playCard", to: { target: 0 }, ignoreCost: "base" }],
  },
};

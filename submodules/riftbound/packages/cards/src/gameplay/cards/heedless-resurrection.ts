import type { CanonicalCardDefinition } from "../definition.ts";

/** Heedless Resurrection */
export const card: CanonicalCardDefinition = {
  id: "unl-142-219",
  printings: ["unl-142-219"],
  behavior: {
    timing: "reaction",
    cardCosts: [{ type: "kill", amount: 1, kinds: ["unit"] }],
    targets: [{ kind: "unit", zone: "trash", owner: "self", maxCostOfPayment: 0 }],
    effects: [{ type: "playCard", to: { target: 0 }, ignoreCost: "base" }],
  },
};

import type { CanonicalCardDefinition } from "../definition.ts";

/** Poppy, Defender of the Meek */
export const card: CanonicalCardDefinition = {
  id: "unl-178-219",
  printings: ["unl-178-219", "unl-178a-219"],
  behavior: {
    effects: [],
    additionalXpCost: { amount: 3, energyDiscount: 3 },
    keywords: { ambush: 1, tank: 1 },
  },
};

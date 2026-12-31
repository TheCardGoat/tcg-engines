import type { CanonicalCardDefinition } from "../definition.ts";

/** Vaults of Helia */
export const card: CanonicalCardDefinition = {
  id: "unl-219-219",
  printings: ["unl-219-219"],
  behavior: {
    effects: [],
    triggers: [{ event: "hold", effects: [{ type: "increaseNonTokenUnitCost", amount: 1 }] }],
  },
};

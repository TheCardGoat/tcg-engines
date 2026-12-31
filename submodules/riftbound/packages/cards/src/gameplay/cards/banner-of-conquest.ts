import type { CanonicalCardDefinition } from "../definition.ts";

/** Banner of Conquest */
export const card: CanonicalCardDefinition = {
  id: "rad-002-167",
  printings: ["rad-002-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1 },
    unitAura: { here: true, keywords: { assault: 1 } },
  },
};

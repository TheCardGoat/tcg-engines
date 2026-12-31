import type { CanonicalCardDefinition } from "../definition.ts";

/** Allay, Eager Admirer */
export const card: CanonicalCardDefinition = {
  id: "unl-041-219",
  printings: ["unl-041-219"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    unitAura: { here: true, battlefield: true, other: true, keywords: { deflect: 1 } },
  },
};

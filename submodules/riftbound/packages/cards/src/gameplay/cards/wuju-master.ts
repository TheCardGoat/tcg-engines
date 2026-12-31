import type { CanonicalCardDefinition } from "../definition.ts";

/** Wuju Master */
export const card: CanonicalCardDefinition = {
  id: "unl-191-219",
  printings: ["unl-191-219", "unl-231-219", "unl-231-star-219"],
  behavior: {
    effects: [],
    keywords: { level: 1 },
    xpBonuses: [
      { minimum: 6, friendlyUnitMight: 1 },
      { minimum: 11, friendlyUnitsEnterReady: true },
    ],
  },
};

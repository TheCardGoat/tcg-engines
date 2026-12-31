import type { CanonicalCardDefinition } from "../definition.ts";
import { hunt } from "../unleashed-helpers.ts";

/** Gustwalker */
export const card: CanonicalCardDefinition = {
  id: "unl-075-219",
  printings: ["unl-075-219"],
  behavior: {
    effects: [],
    keywords: { hunt: 2, level: 1 },
    xpBonuses: [{ minimum: 3, might: 1, keywords: { ganking: 1 } }],
  },
};

import type { CanonicalCardDefinition } from "../definition.ts";
import { hunt } from "../unleashed-helpers.ts";

/** Gemhand Hunter */
export const card: CanonicalCardDefinition = {
  id: "unl-094-219",
  printings: ["unl-094-219"],
  behavior: {
    effects: [],
    keywords: { hunt: 1, level: 1 },
    xpBonuses: [{ minimum: 6, might: 1 }],
  },
};

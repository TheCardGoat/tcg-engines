import type { CanonicalCardDefinition } from "../definition.ts";
import { hunt } from "../unleashed-helpers.ts";

/** Mosstomper */
export const card: CanonicalCardDefinition = {
  id: "unl-047-219",
  printings: ["unl-047-219"],
  behavior: {
    effects: [],
    keywords: { hunt: 2, level: 1 },
    xpBonuses: [{ minimum: 3, might: 1, keywords: { deflect: 1 } }],
  },
};

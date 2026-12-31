import type { CanonicalCardDefinition } from "../definition.ts";
import { hunt } from "../unleashed-helpers.ts";

/** Master Yi, Tempered */
export const card: CanonicalCardDefinition = {
  id: "unl-113-219",
  printings: ["unl-113-219", "unl-113a-219"],
  behavior: {
    effects: [],
    keywords: { hunt: 2, level: 1 },
    xpBonuses: [{ minimum: 6, keywords: { deflect: 1, ganking: 1 } }],
  },
};

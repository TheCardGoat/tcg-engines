import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Death Mark */
export const card: CanonicalCardDefinition = {
  id: "ven-144-166",
  printings: ["ven-144-166"],
  behavior: {
    ...flow({ energy: 1, power: 2, domains: [] }),
    effects: [
      { type: "burn", amount: 3 },
      { type: "token", cardId: "token:shadow-clone", amount: 1, location: "base" },
    ],
  },
};

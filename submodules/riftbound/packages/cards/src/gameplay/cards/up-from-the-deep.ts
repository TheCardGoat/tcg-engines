import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Up from the Deep */
export const card: CanonicalCardDefinition = {
  id: "ven-100-166",
  printings: ["ven-100-166"],
  behavior: {
    ...flow({ energy: 3, power: 0, domains: [] }),
    effects: [{ type: "token", cardId: "token:tentacle", amount: 2, location: "base" }],
  },
};

import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Dredge Up */
export const card: CanonicalCardDefinition = {
  id: "ven-049-166",
  printings: ["ven-049-166"],
  behavior: {
    ...flow({ energy: 2, power: 0, domains: [] }),
    effects: [{ type: "draw", amount: 1 }],
  },
};

import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Dragon Form */
export const card: CanonicalCardDefinition = {
  id: "ven-116-166",
  printings: ["ven-116-166"],
  behavior: {
    ...flow({ energy: 3, power: 0, domains: [] }),
    targets: [{ kind: "unit" }],
    effects: [{ type: "setBaseMight", to: { target: 0 }, amount: 5 }],
  },
};

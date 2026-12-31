import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Onslaught */
export const card: CanonicalCardDefinition = {
  id: "ven-081-166",
  printings: ["ven-081-166"],
  behavior: {
    ...flow({ energy: 4, power: 0, domains: [] }),
    targets: [{ kind: "unit" }],
    effects: [{ type: "modify", to: { target: 0 }, amount: 6 }],
  },
};

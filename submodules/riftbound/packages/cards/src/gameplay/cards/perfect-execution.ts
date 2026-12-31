import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Perfect Execution */
export const card: CanonicalCardDefinition = {
  id: "ven-012-166",
  printings: ["ven-012-166"],
  behavior: {
    ...flow({ energy: 3, power: 1, domains: ["fury"] }),
    targets: [{ kind: "unit" }],
    effects: [
      { type: "ready", to: { target: 0 } },
      { type: "keyword", to: { target: 0 }, keyword: "assault", amount: 3 },
    ],
  },
};

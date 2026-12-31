import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Public Execution */
export const card: CanonicalCardDefinition = {
  id: "ven-154-166",
  printings: ["ven-154-166"],
  behavior: {
    ...flow({ energy: 5, power: 2, domains: [] }),
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "unit", relation: "enemy", lessMightThanTarget: 0 },
    ],
    effects: [{ type: "kill", to: { target: 1 } }],
  },
};

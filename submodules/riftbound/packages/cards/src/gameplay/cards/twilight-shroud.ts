import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Twilight Shroud */
export const card: CanonicalCardDefinition = {
  id: "ven-031-166",
  printings: ["ven-031-166"],
  behavior: {
    ...flow({ energy: 2, power: 0, domains: [] }),
    targets: [{ kind: "unit", relation: "friendly" }],
    effects: [
      { type: "modify", amount: 1, to: { target: 0 } },
      { type: "grantEnemyUntargetable", to: { target: 0 } },
    ],
  },
};

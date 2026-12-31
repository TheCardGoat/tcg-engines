import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Twilight Step */
export const card: CanonicalCardDefinition = {
  id: "ven-105-166",
  printings: ["ven-105-166"],
  behavior: {
    ...flow({ energy: 4, power: 1, domains: ["chaos"] }),
    targets: [{ kind: "unit", maxMight: 3 }],
    effects: [{ type: "move", to: { target: 0 }, choice: 0 }],
  },
};

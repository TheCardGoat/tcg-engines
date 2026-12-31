import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Shuriken Flip */
export const card: CanonicalCardDefinition = {
  id: "ven-140-166",
  printings: ["ven-140-166"],
  behavior: {
    ...flow({ energy: 3, power: 1, domains: [] }),
    targets: [
      { kind: "unit", relation: "enemy", battlefield: true, min: 0, max: 1 },
      { kind: "unit", relation: "friendly" },
    ],
    effects: [
      { type: "damage", to: { target: 0 }, amount: 2 },
      { type: "move", to: { target: 1 }, choice: 0 },
    ],
  },
};

import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Shadow Dash */
export const card: CanonicalCardDefinition = {
  id: "ven-148-166",
  printings: ["ven-148-166"],
  behavior: {
    ...flow({ energy: 5, power: 2, domains: [] }),
    targets: [
      { kind: "unit", relation: "enemy" },
      { kind: "battlefield", occupiedBy: "friendly" },
    ],
    effects: [
      { type: "moveToBattlefield", to: { target: 0 }, battlefieldTarget: 1 },
      {
        type: "ifCount",
        of: { atBattlefield: 1, relation: "friendly" },
        count: 2,
        effects: [{ type: "modify", to: { atBattlefield: 1, relation: "friendly" }, amount: 1 }],
      },
    ],
  },
};

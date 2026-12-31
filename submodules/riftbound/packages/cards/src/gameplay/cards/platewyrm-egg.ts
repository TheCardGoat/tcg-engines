import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Platewyrm Egg */
export const card: CanonicalCardDefinition = {
  id: "ven-075-166",
  printings: ["ven-075-166"],
  behavior: {
    effects: [],
    entersExhausted: true,
    activated: [
      { ...empowerAbility({ energy: 1, power: 0, domains: [] }), exhaust: true },
      {
        timing: "reaction",
        exhaust: true,
        effects: [
          {
            type: "if",
            condition: "sourceEmpowered",
            effects: [{ type: "add", energy: 2 }],
            otherwise: [{ type: "add", energy: 1 }],
          },
        ],
      },
    ],
  },
};

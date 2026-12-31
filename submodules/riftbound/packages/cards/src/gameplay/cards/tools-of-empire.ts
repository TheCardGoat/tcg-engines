import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Tools of Empire */
export const card: CanonicalCardDefinition = {
  id: "ven-077-166",
  printings: ["ven-077-166"],
  behavior: {
    effects: [],
    activated: [
      empowerAbility({ energy: 2, power: 0, domains: [] }),
      {
        exhaust: true,
        targets: [{ kind: "unit" }],
        effects: [
          {
            type: "if",
            condition: "sourceEmpowered",
            effects: [{ type: "modify", to: { target: 0 }, amount: 4 }],
            otherwise: [{ type: "modify", to: { target: 0 }, amount: 2 }],
          },
        ],
      },
    ],
  },
};

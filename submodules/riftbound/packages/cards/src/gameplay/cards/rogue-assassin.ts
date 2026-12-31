import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Rogue Assassin */
export const card: CanonicalCardDefinition = {
  id: "ven-139-166",
  printings: ["ven-139-166", "ven-189-166", "ven-189-star-166"],
  behavior: {
    effects: [],
    activated: [
      empowerAbility({ energy: 3, power: 1, domains: [] }),
      {
        timing: "action",
        exhaust: true,
        targets: [{ kind: "unit", relation: "friendly", inShowdown: true }],
        effects: [
          {
            type: "if",
            condition: "yourTurn",
            effects: [
              { type: "remember", key: "withdrawn", from: { target: 0 } },
              { type: "moveToBase", to: { selected: "withdrawn" } },
              {
                type: "if",
                condition: "sourceEmpowered",
                effects: [{ type: "ready", to: { selected: "withdrawn" } }],
              },
            ],
          },
        ],
      },
    ],
  },
};

import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Ambessa, Respected and Feared */
export const card: CanonicalCardDefinition = {
  id: "ven-136-166",
  printings: ["ven-136-166", "ven-136a-166", "ven-187-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 1, power: 2, domains: ["order"] })],
    empoweredBonus: { keywords: { assault: 2 } },
    empoweredTriggers: [
      {
        event: "attack",
        targets: [{ kind: "unit", relation: "enemy", here: true, lessMightThanSource: true }],
        effects: [{ type: "kill", to: { target: 0 } }],
      },
    ],
  },
};

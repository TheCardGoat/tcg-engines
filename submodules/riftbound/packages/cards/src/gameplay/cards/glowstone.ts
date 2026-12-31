import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Glowstone */
export const card: CanonicalCardDefinition = {
  id: "ven-133-166",
  printings: ["ven-133-166"],
  behavior: {
    effects: [],
    activated: [
      empowerAbility({ energy: 0, power: 2, domains: [] }),
      {
        exhaust: true,
        cardCosts: [{ type: "disempower", amount: 1, self: true }],
        targets: [{ kind: "player" }],
        effects: [{ type: "takeControl", to: "self", player: { target: 0 }, recall: true }],
      },
    ],
    triggers: [
      {
        event: "end",
        effects: [
          { type: "kill", to: "self" },
          { type: "damage", amount: 5, to: { all: { kind: "unit", relation: "friendly" } } },
        ],
      },
    ],
  },
};

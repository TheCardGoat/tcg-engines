import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Kharox */
export const card: CanonicalCardDefinition = {
  id: "ven-114-166",
  printings: ["ven-114-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 6, power: 2, domains: ["chaos"] })],
    triggers: [
      {
        event: "empower",
        targets: [{ kind: "player", relation: "enemy" }],
        effects: [
          { type: "burn", amount: 3, player: { target: 0 } },
          {
            type: "reflexive",
            ability: {
              optional: true,
              targets: [{ kind: "unit", zone: "trash", owner: "opponent" }],
              effects: [{ type: "playCard", to: { target: 0 }, ignoreCost: "base" }],
            },
          },
        ],
      },
    ],
  },
};

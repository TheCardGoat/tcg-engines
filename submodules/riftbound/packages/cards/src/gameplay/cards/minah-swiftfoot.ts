import type { CanonicalCardDefinition } from "../definition.ts";

/** Minah Swiftfoot */
export const card: CanonicalCardDefinition = {
  id: "ven-111-166",
  printings: ["ven-111-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        condition: "moveBattlefield",
        effects: [],
        modes: [
          {
            label: "Each player discards 1",
            effects: [
              { type: "discard", amount: 1, player: "turnPlayer" },
              { type: "discard", amount: 1, player: "nextTurnPlayer" },
            ],
          },
          {
            label: "Each player draws 1",
            effects: [
              { type: "draw", amount: 1, player: "turnPlayer" },
              { type: "draw", amount: 1, player: "nextTurnPlayer" },
            ],
          },
        ],
      },
    ],
  },
};

import type { CanonicalCardDefinition } from "../definition.ts";

/** Zero Point Inflection */
export const card: CanonicalCardDefinition = {
  id: "rad-069-167",
  printings: ["rad-069-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { card: true },
        effects: [{ type: "draw", amount: 2 }],
      },
      {
        event: "drawBatch",
        scope: "friendly",
        minimumOtherHandCardsAtDraw: 9,
        targets: [{ kind: "player", relation: "enemy" }],
        effects: [
          { type: "discardHand" },
          { type: "kill", to: "self" },
          { type: "points", amount: 1, player: { target: 0 } },
        ],
      },
    ],
  },
};

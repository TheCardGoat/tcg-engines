import type { CanonicalCardDefinition } from "../definition.ts";

/** Agony's Embrace */
export const card: CanonicalCardDefinition = {
  id: "rad-153-167",
  printings: ["rad-153-167", "rad-175-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { card: true, fromHidden: true },
        oncePerTurn: true,
        effects: [
          { type: "draw", amount: 1 },
          { type: "if", condition: "opponentsTurn", effects: [{ type: "discard", amount: 1 }] },
        ],
      },
    ],
  },
};

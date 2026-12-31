import type { CanonicalCardDefinition } from "../definition.ts";

/** The Waters' Wage */
export const card: CanonicalCardDefinition = {
  id: "rad-100-167",
  printings: ["rad-100-167"],
  behavior: {
    keywords: { hidden: 1 },
    effects: [
      {
        type: "if",
        condition: { all: ["yourTurn", "playedFromHidden"] },
        effects: [{ type: "token", cardId: "unl-t05", amount: 3, location: "base", ready: true }],
        otherwise: [
          { type: "token", cardId: "unl-t05", amount: 1, location: "base", exhausted: true },
        ],
      },
    ],
  },
};

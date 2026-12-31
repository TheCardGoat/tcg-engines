import type { CanonicalCardDefinition } from "../definition.ts";

/** Draven, Audacious */
export const card: CanonicalCardDefinition = {
  id: "sfd-148-221",
  printings: ["sfd-148-221", "sfd-148a-221"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    triggers: [
      { event: "winCombat", oncePerTurn: true, effects: [{ type: "points", amount: 1 }] },
      {
        event: "death",
        condition: "inCombat",
        effects: [{ type: "points", amount: 1, player: "opponent" }],
      },
    ],
  },
};

import type { CanonicalCardDefinition } from "../definition.ts";

/** Frigid Jewel */
export const card: CanonicalCardDefinition = {
  id: "unl-074-219",
  printings: ["unl-074-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "draw",
        scope: "friendly",
        condition: { cardsDrawnThisTurn: 2 },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "modify", to: { target: 0 }, amount: 2 }],
      },
    ],
  },
};

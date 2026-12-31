import type { CanonicalCardDefinition } from "../definition.ts";

/** Astral Heron */
export const card: CanonicalCardDefinition = {
  id: "ven-044-166",
  printings: ["ven-044-166"],
  // Vendetta FAQ erratum: the next card played after resolution, this turn only.
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        firstCardPlay: true,
        condition: "sourceAtBattlefield",
        effects: [{ type: "nextCardDiscount", energy: 2, power: 2 }],
      },
    ],
  },
};

import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Altar of Memories */
export const card: CanonicalCardDefinition = {
  id: "sfd-169-221",
  printings: ["sfd-169-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        scope: "friendly",
        subject: { kind: "unit" },
        optional: true,
        exhaust: true,
        effects: [
          { type: "draw", amount: 1 },
          { type: "selectCards", key: "memory", from: { hand: "self" }, min: 1, max: 1 },
          {
            type: "choose",
            options: [
              {
                label: "Top of Main Deck",
                effects: [{ type: "putOnDeck", to: { selected: "memory" }, position: "top" }],
              },
              {
                label: "Bottom of Main Deck",
                effects: [{ type: "putOnDeck", to: { selected: "memory" }, position: "bottom" }],
              },
            ],
          },
        ],
      },
    ],
  },
};

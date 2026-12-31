import type { CanonicalCardDefinition } from "../definition.ts";

/** Buhru Captain */
export const card: CanonicalCardDefinition = {
  id: "sfd-091-221",
  printings: ["sfd-091-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        optional: true,
        effects: [
          {
            type: "choose",
            options: [
              { label: "Draw a card", effects: [{ type: "draw", amount: 1 }] },
              { label: "Buff Buhru Captain", effects: [{ type: "buff", to: "self" }] },
            ],
          },
        ],
      },
    ],
  },
};

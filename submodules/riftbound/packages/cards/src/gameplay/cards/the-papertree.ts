import type { CanonicalCardDefinition } from "../definition.ts";

/** The Papertree */
export const card: CanonicalCardDefinition = {
  id: "sfd-219-221",
  printings: ["sfd-219-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "hold",
        effects: [
          { type: "channel", amount: 1, exhausted: true },
          { type: "channel", amount: 1, exhausted: true, player: "opponent" },
        ],
      },
    ],
  },
};

import type { CanonicalCardDefinition } from "../definition.ts";

/** Corina Veraza */
export const card: CanonicalCardDefinition = {
  id: "sfd-179-221",
  printings: ["sfd-179-221"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1 },
    triggers: [
      {
        event: "move",
        condition: "moveBattlefield",
        effects: [{ type: "token", cardId: "ogn-271-298", amount: 3, location: "here" }],
      },
    ],
  },
};

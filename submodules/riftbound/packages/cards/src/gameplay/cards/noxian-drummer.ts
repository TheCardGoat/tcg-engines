import type { CanonicalCardDefinition } from "../definition.ts";

/** Noxian Drummer */
export const card: CanonicalCardDefinition = {
  id: "ogn-222-298",
  printings: ["ogn-222-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        condition: "moveBattlefield",
        effects: [{ type: "token", cardId: "ogn-271-298", amount: 1, location: "here" }],
      },
    ],
  },
};

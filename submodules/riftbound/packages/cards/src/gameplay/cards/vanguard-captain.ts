import type { CanonicalCardDefinition } from "../definition.ts";

/** Vanguard Captain */
export const card: CanonicalCardDefinition = {
  id: "ogn-218-298",
  printings: ["ogn-218-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        condition: "legion",
        effects: [{ type: "token", cardId: "ogn-271-298", amount: 2, location: "here" }],
      },
    ],
  },
};

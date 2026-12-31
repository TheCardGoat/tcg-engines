import type { CanonicalCardDefinition } from "../definition.ts";

/** The Arena's Greatest */
export const card: CanonicalCardDefinition = {
  id: "ogn-290-298",
  printings: ["ogn-290-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "begin",
        condition: "firstBeginning",
        effects: [{ type: "points", amount: 1, player: "eventPlayer" }],
      },
    ],
  },
};

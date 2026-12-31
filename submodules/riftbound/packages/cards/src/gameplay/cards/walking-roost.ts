import type { CanonicalCardDefinition } from "../definition.ts";

/** Walking Roost */
export const card: CanonicalCardDefinition = {
  id: "unl-130-219",
  printings: ["unl-130-219"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    triggers: [
      {
        event: "play",
        effects: [
          { type: "token", cardId: "unl-t02", amount: 1, player: "opponent", location: "choose" },
        ],
      },
    ],
  },
};

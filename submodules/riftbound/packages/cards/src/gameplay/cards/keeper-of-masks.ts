import type { CanonicalCardDefinition } from "../definition.ts";

/** Keeper of Masks */
export const card: CanonicalCardDefinition = {
  id: "unl-081-219",
  printings: ["unl-081-219"],
  behavior: {
    effects: [],
    keywords: { hidden: 1, temporary: 1 },
    triggers: [
      {
        event: "play",
        effects: [
          {
            type: "token",
            cardId: "unl-t06",
            amount: 2,
            location: "here",
            remember: "reflections",
          },
          {
            type: "reflexive",
            selection: "reflections",
            ability: {
              effects: [{ type: "copyUnit", to: { all: { linkedCards: true } }, from: "self" }],
            },
          },
        ],
      },
    ],
  },
};

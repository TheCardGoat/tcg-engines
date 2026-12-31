import type { CanonicalCardDefinition } from "../definition.ts";

/** Deceiver */
export const card: CanonicalCardDefinition = {
  id: "unl-199-219",
  printings: ["unl-199-219", "unl-235-219", "unl-235-star-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        additionalEvents: ["hold"],
        scope: "friendly",
        optional: true,
        exhaust: true,
        cardCosts: [{ type: "discard", amount: 1 }],
        effects: [
          {
            type: "token",
            cardId: "unl-t06",
            amount: 1,
            location: "event",
            ready: true,
            remember: "reflection",
          },
          {
            type: "reflexive",
            selection: "reflection",
            atEventLocation: true,
            ability: {
              targets: [{ kind: "unit", here: true, otherThanLinkedSubject: true }],
              effects: [
                { type: "copyUnit", to: { all: { linkedCards: true } }, from: { target: 0 } },
                {
                  type: "keyword",
                  keyword: "temporary",
                  amount: 1,
                  duration: "permanent",
                  to: { all: { linkedCards: true } },
                },
              ],
            },
          },
        ],
      },
    ],
  },
};

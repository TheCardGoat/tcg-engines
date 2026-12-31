import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/breach-the-void.generated.ts";

export const BreachTheVoid = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  abilities: [
    {
      kind: "triggered",
      text: "Void: Draw a card.",
      trigger: { event: "banished" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
  effects: [
    {
      type: "effectGroup",
      effects: [
        {
          type: "conditional",
          condition: {
            type: "banishedCount",
            controller: "friendly",
            comparison: { operator: "gte", value: 1 },
          },
          then: [
            {
              type: "modifyStats",
              target: { type: "card", controller: "any", chosen: true },
              attack: 2,
              defense: 2,
              duration: "endOfTurn",
            },
            {
              type: "gainKeyword",
              target: { type: "card", controller: "any", chosen: true },
              keyword: "undisputed",
              duration: "endOfTurn",
            },
            {
              type: "optional",
              prompt: "Draw a card?",
              effects: [{ type: "draw", controller: "friendly", amount: 1 }],
            },
          ],
          otherwise: [
            {
              type: "modifyStats",
              target: { type: "card", controller: "any", chosen: true },
              attack: 1,
              defense: 1,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});

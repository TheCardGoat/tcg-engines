import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/triumphant-revitalization.generated.ts";
export const TriumphantRevitalization = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is white.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        zones: ["contender"],
        controller: "friendly",
        colors: ["white"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "effectGroup",
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "declared",
            index: 0,
            selector: { type: "contenderOrClash", controller: "friendly" },
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
        {
          type: "gainHealth",
          controller: "friendly",
          target: {
            type: "declared",
            index: 1,
            selector: { type: "contender", controller: "any" },
          },
          amount: 3,
        },
        { type: "draw", controller: "friendly", amount: 1 },
      ],
    },
  ],
});

import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/deflating.generated.ts";

export const Deflating = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is black.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["contender"],
        zones: ["contender"],
        colors: ["black"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      attack: -1,
      defense: -1,
      duration: "endOfTurn",
    },
    {
      type: "conditional",
      condition: { type: "paidResourceColor", color: "black" },
      then: [
        {
          type: "modifyStats",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
          attack: -1,
          defense: -1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      type: "watchDefeat",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});

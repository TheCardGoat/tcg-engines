import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/under-pressure.generated.ts";

export const UnderPressure = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is black.",
    condition: {
      type: "cardCount",
      target: { type: "card", controller: "friendly", cardTypes: ["contender"], colors: ["black"] },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "conditional",
      condition: {
        type: "targetIsLegal",
        target: { type: "contenderOrClash", controller: "friendly", chosen: true },
      },
      then: [
        {
          type: "optional",
          prompt: "Discard one card to draw two cards?",
          effects: [
            { type: "discard", controller: "friendly", amount: 1 },
            {
              type: "conditional",
              condition: { type: "discardedCountAtLeast", value: 1 },
              then: [{ type: "draw", controller: "friendly", amount: 2 }],
            },
          ],
        },
        {
          type: "conditional",
          condition: { type: "magnitudeAtLeast", value: 15 },
          then: [
            {
              type: "modifyStats",
              target: { type: "contenderOrClash", controller: "friendly", chosen: true },
              attack: 2,
              defense: 2,
              duration: "endOfTurn",
            },
          ],
          otherwise: [
            {
              type: "modifyStats",
              target: { type: "contenderOrClash", controller: "friendly", chosen: true },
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

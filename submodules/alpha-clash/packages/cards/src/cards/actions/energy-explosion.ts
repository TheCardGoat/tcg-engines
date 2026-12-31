import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/energy-explosion.generated.ts";

export const EnergyExplosion = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is red.",
    condition: {
      type: "cardCount",
      target: { type: "card", cardTypes: ["contender"], controller: "friendly", colors: ["red"] },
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
          type: "modifyStats",
          target: { type: "contenderOrClash", controller: "friendly", chosen: true },
          attack: 2,
          defense: 2,
          duration: "endOfTurn",
        },
        {
          type: "optional",
          prompt: "Draw one card?",
          effects: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});

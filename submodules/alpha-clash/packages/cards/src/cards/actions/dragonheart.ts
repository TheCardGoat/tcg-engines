import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/dragonheart.generated.ts";

const target = { type: "contender", controller: "friendly", chosen: true } as const;
export const Dragonheart = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is a green Alpha.",
    condition: {
      type: "allOf",
      conditions: [
        {
          type: "cardCount",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["contender"],
            colors: ["green"],
          },
          comparison: { operator: "gte", value: 1 },
        },
        { type: "contenderHasSymbol", controller: "friendly", symbol: "alpha" },
      ],
    },
  },
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target },
      then: [
        { type: "modifyStats", target, attack: 2, defense: 2, duration: "endOfTurn" },
        {
          type: "lookTopPick",
          amount: 3,
          optionalPick: true,
          revealPick: true,
          remainderDestination: "bottom",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["deck"],
            cardTypes: ["action", "accessory", "clashground", "contender"],
          },
        },
      ],
    },
  ],
});

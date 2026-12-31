import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/heat-of-battle.generated.ts";
export const HeatOfBattle = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is red.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        controller: "friendly",
        zones: ["contender"],
        colors: ["red"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "dealDamage",
      damageType: "non-clash",
      amount: 2,
      target: {
        type: "declared",
        index: 0,
        selector: { type: "card", cardTypes: ["clash"], controller: "friendly", zones: ["clash"] },
      },
      thenIfDealt: [
        {
          type: "dealDamage",
          damageType: "non-clash",
          amount: 4,
          target: {
            type: "declared",
            index: 1,
            selector: {
              type: "card",
              cardTypes: ["clash"],
              controller: "opponent",
              zones: ["clash"],
            },
          },
        },
      ],
    },
  ],
});

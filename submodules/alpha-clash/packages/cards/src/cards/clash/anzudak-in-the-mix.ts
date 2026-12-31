import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/anzudak-in-the-mix.generated.ts";

export const AnzudakInTheMix = defineCard(acPrintedCard, {
  keywords: ["flight"],
  selfCostReduction: {
    optional: true,
    conditionalPips: [
      {
        condition: {
          type: "cardCount",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            zones: ["accessory"],
            subtypes: ["trap"],
          },
          comparison: { operator: "gte", value: 1 },
        },
        pips: { red: 1 },
      },
      {
        condition: {
          type: "cardCount",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clashground"],
            zones: ["clashground"],
          },
          comparison: { operator: "gte", value: 1 },
        },
        pips: { red: 1 },
      },
    ],
  },
  abilities: [
    {
      kind: "triggered",
      text: "When revealed by Wrath, you may draw a card.",
      trigger: { event: "revealedForWrath" },
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});

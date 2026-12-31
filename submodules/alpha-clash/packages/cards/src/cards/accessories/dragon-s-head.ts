import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dragon-s-head.generated.ts";

export const DragonSHead = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: acPrintedCard.text,
      sendToIncreaseNonClashDamage: {
        amount: 1,
        extraIfAny: [
          {
            type: "cardCount",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["contender", "clash", "accessory"],
              faceDown: false,
              affiliations: ["dragon"],
            },
            comparison: { operator: "gte", value: 1 },
          },
          {
            type: "cardCount",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["contender", "clash", "accessory"],
              faceDown: false,
              symbols: ["dragon"],
            },
            comparison: { operator: "gte", value: 1 },
          },
          {
            type: "cardCount",
            target: {
              type: "card",
              zones: ["clashground"],
              controller: "friendly",
              cardTypes: ["clashground"],
            },
            comparison: { operator: "gte", value: 1 },
          },
        ],
      },
    },
  ],
});

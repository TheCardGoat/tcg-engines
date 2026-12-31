import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/quick-draw.generated.ts";

export const QuickDraw = defineCard(acPrintedCard, {
  responseCondition: {
    type: "allOf",
    conditions: [
      {
        type: "cardCount",
        target: { type: "card", controller: "opponent", attacking: true },
        comparison: { operator: "gte", value: 1 },
      },
      {
        type: "cardCount",
        target: { type: "card", controller: "friendly", cardTypes: ["clash"], beingAttacked: true },
        comparison: { operator: "gte", value: 1 },
      },
    ],
  },
  effects: [
    {
      type: "attach",
      weapon: {
        type: "declared",
        index: 0,
        selector: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory"],
          subtypes: ["weapon"],
        },
      },
      host: {
        type: "declared",
        index: 1,
        selector: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          zones: ["clash"],
          beingAttacked: true,
        },
      },
    },
    {
      type: "detachAfterClash",
      target: {
        type: "declared",
        index: 0,
        selector: { type: "card", cardTypes: ["accessory"], subtypes: ["weapon"] },
      },
    },
  ],
});

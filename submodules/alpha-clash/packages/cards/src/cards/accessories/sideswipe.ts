import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/sideswipe.generated.ts";
const accessory = {
  type: "declared",
  index: 0,
  optional: true,
  selector: {
    type: "card",
    controller: "any",
    cardTypes: ["accessory"],
    zones: ["accessory", "clash"],
  },
} as const;
export const Sideswipe = defineCard(acPrintedCard, {
  responseCondition: {
    type: "answeredPlayCardType",
    cardType: "accessory",
    subtypes: ["trap"],
    trapActivation: true,
  },
  effects: [
    { type: "negate", toZone: "setAccessory" },
    {
      type: "conditional",
      condition: {
        type: "allOf",
        conditions: [
          {
            type: "cardCount",
            target: {
              type: "card",
              controller: "friendly",
              cardTypes: ["clash"],
              zones: ["clash"],
            },
            comparison: { operator: "gte", value: 2 },
          },
          { type: "targetIsLegal", target: accessory },
        ],
      },
      then: [
        {
          type: "optional",
          prompt: "Send the declared Accessory to Oblivion?",
          effects: [{ type: "sendToOblivion", target: accessory }],
        },
      ],
    },
  ],
});

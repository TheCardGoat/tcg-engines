import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/bullseye.generated.ts";

export const Bullseye = defineCard(acPrintedCard, {
  responseCondition: {
    type: "cardCount",
    target: {
      type: "card",
      cardTypes: ["accessory"],
      subtypes: ["contender-weapon"],
      attachedToContender: true,
    },
    comparison: { operator: "gte", value: 1 },
  },
  effects: [
    {
      type: "dealDamage",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
      },
      amount: 5,
      damageType: "non-clash",
    },
  ],
});

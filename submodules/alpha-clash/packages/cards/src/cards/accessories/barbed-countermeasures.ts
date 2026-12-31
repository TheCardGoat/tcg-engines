import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/barbed-countermeasures.generated.ts";
const player = {
  type: "declared",
  index: 0,
  selector: { type: "player", controller: "any" },
} as const;
export const BarbedCountermeasures = defineCard(acPrintedCard, {
  effects: [
    {
      type: "dealDamage",
      target: {
        type: "playerCards",
        player,
        selector: { type: "card", zones: ["contender"], cardTypes: ["contender"] },
      },
      amount: {
        type: "count",
        target: {
          type: "playerCards",
          player,
          selector: {
            type: "card",
            zones: ["accessory"],
            cardTypes: ["accessory"],
            subtypes: ["trap"],
          },
        },
      },
      damageType: "non-clash",
    },
  ],
});

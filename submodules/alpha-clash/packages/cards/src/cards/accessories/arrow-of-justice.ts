import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/arrow-of-justice.generated.ts";
export const ArrowOfJustice = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "healthLostThisTurn", comparison: { operator: "gte", value: 1 } },
      then: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            cardTypes: ["accessory"],
            zones: ["accessory", "clash", "contender"],
            chosen: true,
          },
        },
      ],
    },
  ],
});

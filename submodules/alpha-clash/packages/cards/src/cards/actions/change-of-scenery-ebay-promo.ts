import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/change-of-scenery-ebay-promo.generated.ts";
export const ChangeOfSceneryEbayPromo = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        {
          type: "returnToHand",
          target: {
            type: "card",
            cardTypes: ["clashground"],
            zones: ["clashground"],
            chosen: true,
          },
        },
      ],
    },
  ],
});

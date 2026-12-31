import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/cyclone-arrow.generated.ts";
export const CycloneArrow = defineCard(acPrintedCard, {
  effects: [
    {
      type: "engage",
      target: {
        type: "card",
        controller: "opponent",
        zones: ["clash"],
        cardTypes: ["clash"],
        chosen: true,
      },
    },
  ],
});

import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/home-field-advantage.generated.ts";
export const HomeFieldAdvantage = defineCard(acPrintedCard, {
  effects: [
    {
      type: "negate",
      toZone: "sendOblivion",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        subtypes: ["trap"],
        zones: ["accessory"],
        activating: true,
        costAtLeast: 3,
        chosen: true,
      },
    },
  ],
});

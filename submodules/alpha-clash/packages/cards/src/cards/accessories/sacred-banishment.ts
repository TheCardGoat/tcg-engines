import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/sacred-banishment.generated.ts";

export const SacredBanishment = defineCard(acPrintedCard, {
  effects: [
    {
      type: "returnToDeckTop",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["standby"],
        controller: "any",
        chosen: true,
      },
    },
  ],
});

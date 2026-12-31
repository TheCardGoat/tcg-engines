import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/solar-flare.generated.ts";

export const SolarFlare = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
        attackAtMost: 2,
      },
    },
  ],
});

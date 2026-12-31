import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/menacing-presence.generated.ts";

export const MenacingPresence = defineCard(acPrintedCard, {
  effects: [
    {
      type: "suppressAbilities",
      target: {
        type: "card",
        cardTypes: ["clashground"],
        zones: ["clashground"],
        controller: "opponent",
      },
    },
  ],
});

import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/sphere-of-protection.generated.ts";
export const SphereOfProtection = defineCard(acPrintedCard, {
  effects: [
    {
      type: "grantProtection",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
      damageType: "any",
      duration: "endOfTurn",
    },
  ],
});

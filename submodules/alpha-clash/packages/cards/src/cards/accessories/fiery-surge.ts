import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/fiery-surge.generated.ts";
export const FierySurge = defineCard(acPrintedCard, {
  effects: [
    {
      type: "dealDamage",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "any",
        chosen: true,
      },
      amount: {
        type: "count",
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
      },
      damageType: "non-clash",
    },
  ],
});

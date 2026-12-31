import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/erupting-force.generated.ts";

export const EruptingForce = defineCard(acPrintedCard, {
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
      amount: 1,
      damageType: "non-clash",
    },
    {
      type: "dealDamage",
      target: {
        type: "playerCards",
        player: { type: "player", controller: "opponent", chosen: true },
        selector: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
      },
      amount: 2,
      damageType: "non-clash",
    },
  ],
});

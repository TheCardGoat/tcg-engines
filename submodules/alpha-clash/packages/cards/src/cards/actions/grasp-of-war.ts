import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/grasp-of-war.generated.ts";
export const GraspOfWar = defineCard(acPrintedCard, {
  effects: [
    {
      type: "dealDamage",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        keywords: ["flight"],
        chosen: true,
      },
      amount: 5,
      damageType: "non-clash",
    },
  ],
});

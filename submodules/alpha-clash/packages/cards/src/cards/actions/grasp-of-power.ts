import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/grasp-of-power.generated.ts";
export const GraspOfPower = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        zones: ["accessory", "clash"],
        costAtMost: 1,
        chosen: true,
      },
    },
  ],
});

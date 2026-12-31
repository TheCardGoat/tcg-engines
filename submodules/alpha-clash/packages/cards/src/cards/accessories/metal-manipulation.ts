import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/metal-manipulation.generated.ts";
const host = {
  type: "card",
  controller: "friendly",
  cardTypes: ["clash"],
  zones: ["clash"],
} as const;
export const MetalManipulation = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayTargets", target: host },
  effects: [
    {
      type: "attach",
      chooseHost: true,
      weapon: {
        type: "declared",
        index: 0,
        selector: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory"],
          subtypes: ["weapon"],
          zones: ["accessory", "clash"],
          costAtMost: 3,
        },
      },
      host: { type: "answeredTargets", selector: host },
    },
  ],
});

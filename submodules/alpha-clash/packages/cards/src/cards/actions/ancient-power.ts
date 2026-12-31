import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/ancient-power.generated.ts";
export const AncientPower = defineCard(acPrintedCard, {
  effects: [
    {
      type: "banishUntilLeavesPlay",
      target: {
        type: "declared",
        index: 0,
        selector: { type: "card", cardTypes: ["clash"], zones: ["clash"], attacking: true },
      },
      until: {
        type: "declared",
        index: 1,
        selector: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory"],
          subtypes: ["weapon"],
          zones: ["clash", "accessory"],
        },
      },
    },
  ],
});

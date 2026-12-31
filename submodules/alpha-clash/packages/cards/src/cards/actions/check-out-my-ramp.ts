import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/check-out-my-ramp.generated.ts";
export const CheckOutMyRamp = defineCard(acPrintedCard, {
  effects: [
    {
      type: "selectCards",
      target: { type: "card", zones: ["hand"], controller: "friendly" },
      min: 1,
      max: 1,
      moveRequirement: "resource",
      then: [
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "selected", zones: ["hand"] },
          destination: "resource",
        },
      ],
    },
  ],
});

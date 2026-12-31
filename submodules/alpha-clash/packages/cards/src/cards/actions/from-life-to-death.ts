import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/from-life-to-death.generated.ts";
export const FromLifeToDeath = defineCard(acPrintedCard, {
  healthCostReduction: { max: 4, color: "black" },
  effects: [
    {
      type: "effectGroup",
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "opponent",
            zones: ["clash"],
            cardTypes: ["clash"],
            costAtMost: 5,
            chosen: true,
          },
        },
        { type: "banish", target: { type: "source" } },
      ],
    },
  ],
});

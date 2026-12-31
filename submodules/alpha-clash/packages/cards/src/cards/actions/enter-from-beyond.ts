import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/enter-from-beyond.generated.ts";
export const EnterFromBeyond = defineCard(acPrintedCard, {
  discardCostReduction: { amount: 1, reduction: 1, color: "black" },
  effects: [
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "any",
            zones: ["oblivion"],
            cardTypes: ["clash"],
            costAtMost: 1,
          },
          min: 1,
          max: 1,
          moveRequirement: "clash",
          then: [
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "selected", zones: ["oblivion"] },
              destination: "clash",
            },
          ],
        },
      ],
    },
  ],
});

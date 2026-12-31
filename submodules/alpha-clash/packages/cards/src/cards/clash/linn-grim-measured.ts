import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/linn-grim-measured.generated.ts";

export const LinnGrimMeasured = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "Target opponent diminishes three unless they engage a ready resource.",
      effects: [
        {
          type: "playerChoice",
          controller: "opponent",
          target: { type: "player", controller: "opponent", chosen: true },
          effects: [
            {
              type: "selectCards",
              target: {
                type: "card",
                zones: ["resource"],
                controller: "friendly",
                status: "ready",
              },
              min: 0,
              max: 1,
              prompt: "Engage a resource to avoid diminishing three?",
              then: [
                {
                  type: "conditional",
                  condition: {
                    type: "compareAmounts",
                    left: { type: "selectedCount" },
                    operator: "gt",
                    right: 0,
                  },
                  then: [{ type: "engage", target: { type: "selected", zones: ["resource"] } }],
                  otherwise: [{ type: "diminish", amount: 3, controller: "friendly" }],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      trigger: { event: "victory" },
      text: "Target opponent diminishes one.",
      effects: [
        {
          type: "diminish",
          controller: "opponent",
          target: { type: "player", controller: "opponent", chosen: true },
          amount: 1,
        },
      ],
    },
  ],
});

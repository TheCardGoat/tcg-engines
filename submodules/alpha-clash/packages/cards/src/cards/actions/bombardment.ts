import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/bombardment.generated.ts";

export const Bombardment = defineCard(acPrintedCard, {
  effects: [
    {
      type: "effectGroup",
      effects: [
        {
          type: "chooseCount",
          controller: "friendly",
          max: 3,
          prompt: "Choose how many cards to diminish (0–3)",
          then: [
            { type: "diminish", controller: "friendly", amount: { type: "chosenCount" } },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "dealDamage",
                  target: {
                    type: "card",
                    cardTypes: ["clash"],
                    zones: ["clash"],
                    controller: "any",
                    chosen: true,
                  },
                  amount: { type: "movedCount" },
                  damageType: "non-clash",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});

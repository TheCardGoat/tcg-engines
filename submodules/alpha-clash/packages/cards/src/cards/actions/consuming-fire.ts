import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/consuming-fire.generated.ts";

export const ConsumingFire = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        zones: ["accessory", "clash"],
        chosen: true,
      },
    },
    {
      type: "conditional",
      condition: { type: "movedCountAtLeast", value: 1 },
      then: [
        {
          type: "wrath",
          effects: [
            {
              type: "chooseTarget",
              prompt: "Wrath: send an Accessory to Oblivion",
              target: { type: "card", cardTypes: ["accessory"], zones: ["accessory", "clash"] },
              effects: [
                {
                  type: "sendToOblivion",
                  target: {
                    type: "card",
                    cardTypes: ["accessory"],
                    zones: ["accessory", "clash"],
                    chosen: true,
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});

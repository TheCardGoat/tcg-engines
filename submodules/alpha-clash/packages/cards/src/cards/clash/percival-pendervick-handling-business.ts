import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/percival-pendervick-handling-business.generated.ts";

export const PercivalPendervickHandlingBusiness = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "On entry you may discard a card to send an Accessory to Oblivion.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        { type: "discard", controller: "friendly", amount: 1 },
        {
          type: "conditional",
          condition: { type: "discardedCountAtLeast", value: 1 },
          then: [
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
});

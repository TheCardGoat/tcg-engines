import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/iron-piston-diminishing-returns.generated.ts";

const target = {
  type: "card",
  controller: "any",
  zones: ["accessory", "clash", "contender", "clashground"],
  cardTypes: ["accessory"],
  costAtMost: 3,
  chosen: true,
} as const;
export const IronPistonDiminishingReturns = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Challenge: You may send target Accessory with an initial resource cost of three or less to Oblivion. If you do, diminish a number of cards equal to that card's resource cost.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [
        {
          type: "optional",
          prompt: "Send the declared Accessory to Oblivion?",
          effects: [
            { type: "sendToOblivion", target },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "diminish",
                  controller: "friendly",
                  amount: { type: "movedResourceCostTotal" },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});

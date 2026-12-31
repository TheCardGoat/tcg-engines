import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cherry-bomb-eliminating-threats.generated.ts";

export const CherryBombEliminatingThreats = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Challenge: You may discard a card to damage a defending Clash card for its colored cost and copy up to that many tokens on Defeat.",
      trigger: { event: "dealtClashDamageToContender" },
      optional: true,
      condition: {
        type: "cardCount",
        target: { type: "card", zones: ["hand"], controller: "friendly" },
        comparison: { operator: "gte", value: 1 },
      },
      effects: [
        { type: "discard", controller: "friendly", amount: 1, bind: "discard" },
        {
          type: "withX",
          amount: { type: "boundProperty", binding: "discard", property: "specificResourceCost" },
          effects: [
            {
              type: "dealDamage",
              target: {
                type: "card",
                zones: ["clash"],
                cardTypes: ["clash"],
                controller: "opponent",
                chosen: true,
              },
              amount: "x",
              damageType: "non-clash",
              thenIfDefeated: [
                {
                  type: "selectCards",
                  target: {
                    type: "card",
                    zones: ["clash", "accessory"],
                    controller: "friendly",
                    tokenOnly: true,
                  },
                  targeted: true,
                  min: 0,
                  max: "x",
                  then: [{ type: "copyTokens", target: { type: "selected" } }],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});

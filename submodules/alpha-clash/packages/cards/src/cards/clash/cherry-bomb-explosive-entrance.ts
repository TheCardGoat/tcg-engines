import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cherry-bomb-explosive-entrance.generated.ts";

export const CherryBombExplosiveEntrance = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "May discard for initial cost damage and may draw for a Defeat target.",
      trigger: { event: "enterPlay" },
      optional: true,
      condition: {
        type: "cardCount",
        target: { type: "card", controller: "friendly", zones: ["hand"] },
        comparison: { operator: "gte", value: 1 },
      },
      effects: [
        {
          type: "bindTarget",
          binding: "victim",
          target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
        },
        { type: "discard", controller: "friendly", amount: 1, bind: "charge" },
        {
          type: "conditional",
          condition: { type: "discardedCountAtLeast", value: 1 },
          then: [
            {
              type: "dealDamage",
              target: { type: "bound", binding: "victim" },
              amount: { type: "boundProperty", binding: "charge", property: "resourceCostTotal" },
              damageType: "non-clash",
            },
            {
              type: "conditional",
              condition: { type: "boundHasDefeatTrigger", binding: "victim" },
              then: [
                {
                  type: "optional",
                  prompt: "Draw for the Defeat ability?",
                  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});

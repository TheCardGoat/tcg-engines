import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/from-the-shadows.generated.ts";

const attacker = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["clash"],
  attacking: true,
  chosen: true,
} as const;

export const FromTheShadows = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target: attacker },
      then: [
        { type: "bindTarget", binding: "shadows-attacker", target: attacker },
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            nonCopy: true,
            cardTypes: ["clash", "accessory", "action", "clashground"],
            zones: ["clash", "accessory", "clashground", "resource", "standby"],
          },
          min: 1,
          max: 1,
          then: [
            { type: "sendToOblivion", target: { type: "selected" } },
            {
              type: "conditional",
              condition: {
                type: "allOf",
                conditions: [
                  { type: "movedCountAtLeast", value: 1 },
                  { type: "targetIsLegal", target: attacker },
                  {
                    type: "compareAmounts",
                    left: {
                      type: "boundProperty",
                      binding: "shadows-attacker",
                      property: "resourceCostTotal",
                    },
                    operator: "lte",
                    right: { type: "movedResourceCostTotal" },
                  },
                ],
              },
              then: [{ type: "sendToOblivion", target: attacker }],
            },
          ],
        },
      ],
    },
  ],
});

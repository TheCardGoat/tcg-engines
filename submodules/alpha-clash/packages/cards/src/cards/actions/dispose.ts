import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/dispose.generated.ts";

const target = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
export const Dispose = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target },
      then: [
        {
          type: "selectCards",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
          min: 1,
          max: 1,
          then: [
            { type: "sendToOblivion", target: { type: "selected" } },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "dealDamage",
                  target,
                  amount: { type: "movedAttackPower" },
                  damageType: "non-clash",
                },
                { type: "draw", controller: "friendly", amount: 1 },
              ],
            },
          ],
        },
      ],
    },
  ],
});

import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/soul-barrier.generated.ts";

export const SoulBarrier = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        {
          type: "selectCards",
          moveRequirement: "sendOblivion",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
          min: 1,
          max: 1,
          then: [
            {
              type: "sendToOblivion",
              target: { type: "selected", zones: ["clash"] },
              bind: "soul",
            },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "preventNextGlobalDamage",
                  amount: { type: "boundProperty", binding: "soul", property: "resourceCostTotal" },
                  damageType: "non-clash",
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      type: "selectCards",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        subtypes: ["trap"],
        zones: ["hand"],
        controller: "friendly",
      },
      min: 0,
      max: 1,
      then: [{ type: "setFaceDown", target: { type: "selected", zones: ["hand"] } }],
    },
  ],
});

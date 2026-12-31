import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/metal-barrage.generated.ts";
export const MetalBarrage = defineCard(acPrintedCard, {
  effects: [
    {
      type: "dealDamage",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
      },
      amount: 2,
      damageType: "non-clash",
      thenIfDefeated: [
        {
          type: "chooseTarget",
          target: { type: "contender", controller: "any" },
          effects: [
            {
              type: "dealDamage",
              target: { type: "contender", controller: "any", chosen: true },
              amount: 2,
              damageType: "non-clash",
            },
          ],
        },
      ],
    },
  ],
});

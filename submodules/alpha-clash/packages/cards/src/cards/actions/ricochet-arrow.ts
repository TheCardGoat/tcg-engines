import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/ricochet-arrow.generated.ts";
const selector = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["clash"],
  controller: "opponent",
} as const;
const first = { type: "declared", index: 0, selector } as const;
const second = { type: "declared", index: 1, selector } as const;
export const RicochetArrow = defineCard(acPrintedCard, {
  targetDeclaration: { target: selector, min: 2, max: 2 },
  effects: [
    {
      type: "conditional",
      condition: {
        type: "allOf",
        conditions: [
          { type: "targetIsLegal", target: first },
          { type: "targetIsLegal", target: second },
        ],
      },
      then: [
        { type: "dealDamage", amount: 2, damageType: "non-clash", target: first },
        {
          type: "conditional",
          condition: {
            type: "cardCount",
            target: {
              type: "card",
              cardTypes: ["clashground"],
              zones: ["clashground"],
              controller: "friendly",
            },
            comparison: { operator: "gte", value: 1 },
          },
          then: [{ type: "dealDamage", amount: 2, damageType: "non-clash", target: second }],
        },
      ],
    },
  ],
});

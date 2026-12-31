import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/negating.generated.ts";
const protectedCard = {
  type: "declared",
  index: 0,
  selector: { type: "contenderOrClash", controller: "any" },
} as const;
const boostedCard = {
  type: "declared",
  index: 1,
  selector: { type: "contenderOrClash", controller: "any" },
} as const;
export const Negating = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is white.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        zones: ["contender"],
        controller: "friendly",
        colors: ["white"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "conditional",
      condition: {
        type: "allOf",
        conditions: [
          { type: "targetIsLegal", target: protectedCard },
          { type: "targetIsLegal", target: boostedCard },
        ],
      },
      then: [
        {
          type: "preventNextDamage",
          target: protectedCard,
          amount: 2,
          damageType: "any",
          duration: "endOfTurn",
        },
        { type: "draw", controller: "friendly", amount: 1 },
        {
          type: "conditional",
          condition: { type: "paidResourceColor", color: "white" },
          then: [
            {
              type: "modifyStats",
              target: boostedCard,
              attack: 1,
              defense: 1,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});

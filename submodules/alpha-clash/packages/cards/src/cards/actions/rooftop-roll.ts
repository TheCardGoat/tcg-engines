import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/rooftop-roll.generated.ts";

const target = { type: "contenderOrClash", controller: "friendly", chosen: true } as const;
export const RooftopRoll = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target },
      then: [
        { type: "preventNextDamage", target, amount: 3, damageType: "any", duration: "endOfTurn" },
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
          then: [
            {
              type: "optional",
              prompt: "Draw a card?",
              effects: [{ type: "draw", controller: "friendly", amount: 1 }],
            },
          ],
        },
      ],
    },
  ],
});

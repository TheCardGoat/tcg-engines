import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/clarity-s-sacrifice.generated.ts";
const selector = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["clash"],
  controller: "friendly",
} as const;
const sent = { type: "declared", index: 0, selector } as const;
const protectedCard = { type: "declared", index: 1, selector } as const;
export const ClaritySSacrifice = defineCard(acPrintedCard, {
  targetDeclaration: { target: selector, min: 2, max: 2 },
  effects: [
    {
      type: "conditional",
      condition: {
        type: "allOf",
        conditions: [
          { type: "targetIsLegal", target: sent },
          { type: "targetIsLegal", target: protectedCard },
        ],
      },
      then: [
        { type: "sendToOblivion", target: sent },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "grantProtection",
              target: protectedCard,
              damageType: "non-clash",
              duration: "endOfTurn",
            },
            { type: "draw", controller: "friendly", amount: 1 },
          ],
        },
      ],
    },
  ],
});

import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/clarity-ageless-defender.generated.ts";
export const ClarityAgelessDefender = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "At the beginning of your draw step, you may look at the top two cards, then put any number on the bottom and the rest on top in any order.",
      healthThreshold: 30,
      trigger: { event: "startOfDrawStep" },
      optional: true,
      effects: [{ type: "foretell", amount: 2 }],
    },
    {
      kind: "activated",
      text: "Once per turn, during your Primary Phase, look at the top three cards, put them back on top in any order, then draw one card.",
      oncePerTurn: true,
      phase: "primary",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 10 },
      },
      effects: [
        {
          type: "foretell",
          amount: 3,
          topOnly: true,
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});

import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/i-like-a-good-challenge.generated.ts";
export const ILikeAGoodChallenge = defineCard(acPrintedCard, {
  // The engine's two-player match has exactly one opposing player.
  targetDeclaration: {
    min: 1,
    max: 1,
    target: { type: "contenderOrClash", controller: "friendly" },
  },
  effects: [
    {
      type: "conditional",
      condition: {
        type: "compareClashCardCounts",
        controller: "opponent",
        comparedTo: "friendly",
        operator: "gt",
      },
      then: [
        {
          type: "modifyStats",
          target: { type: "contenderOrClash", controller: "friendly", chosen: true },
          attack: 2,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});

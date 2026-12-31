import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/iron-piston-returning-to-battle.generated.ts";

export const IronPistonReturningToBattle = defineCard(acPrintedCard, {
  keywords: ["restore"],
  keywordValues: { restore: 1 },
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "diminished" },
      text: "Discover: Recover a Clash card costing at most the number of cards you diminished this turn.",
      effects: [
        {
          type: "returnToHand",
          target: {
            type: "card",
            zones: ["oblivion"],
            controller: "friendly",
            cardTypes: ["clash"],
            costAtMostDiminishedThisTurn: true,
            chosen: true,
          },
        },
      ],
    },
  ],
});

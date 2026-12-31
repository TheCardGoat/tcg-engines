import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/breaking-news.generated.ts";

export const BreakingNews = defineCard(acPrintedCard, {
  playCondition: {
    text: "Play a Clashground first. Only one Breaking News each turn.",
    condition: {
      type: "allOf",
      conditions: [
        { type: "playedCardTypeThisTurn", cardType: "clashground" },
        {
          type: "playedNameThisTurn",
          name: "Breaking News",
          comparison: { operator: "eq", value: 0 },
        },
      ],
    },
  },
  effects: [
    { type: "ready", target: { type: "contenderOrClash", controller: "any", chosen: true } },
  ],
});

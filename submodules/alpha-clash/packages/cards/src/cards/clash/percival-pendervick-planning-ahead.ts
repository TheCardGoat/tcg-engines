import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/percival-pendervick-planning-ahead.generated.ts";
import { outnumbered, fewerCardsInHand } from "../../authoring/nexus.ts";
export const PercivalPendervickPlanningAhead = defineCard(acPrintedCard, {
  playCondition: {
    text: "You need fewer cards in hand than an opposing player.",
    condition: fewerCardsInHand,
  },
  abilities: [
    {
      kind: "static",
      text: "Breakthrough while you control fewer Accessories.",
      condition: outnumbered,
      grantKeyword: { target: { type: "self" }, keyword: "breakthrough" },
    },
    {
      kind: "triggered",
      text: "Trigger - Defeat: Target opposing player discards a card.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "discard",
          controller: "opponent",
          target: { type: "player", controller: "opponent", chosen: true },
          amount: 1,
        },
      ],
    },
  ],
});

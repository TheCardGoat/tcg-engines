import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/alpha-aster-the-preeminent.generated.ts";

export const AlphaAsterThePreeminent = defineCard(acPrintedCard, {
  keywords: ["observant"],
  abilities: [
    {
      kind: "triggered",
      text: "If the Portal is open, put a Clashground from hand into play up to your resource count.",
      trigger: { event: "defeated" },
      condition: { type: "portal", open: true },
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            zones: ["hand"],
            cardTypes: ["clashground"],
            controller: "friendly",
            costAtMostResourceCount: "friendly",
          },
          min: 0,
          max: 1,
          then: [
            {
              type: "tutor",
              target: { type: "selected", zones: ["hand"] },
              controller: "friendly",
              destination: "clashground",
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Your opponent's first Clash played on their turn gets Observant.",
      condition: { type: "activeTurn", owner: "opponent" },
      grantKeyword: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "opponent",
          cardTypes: ["clash"],
          firstClashPlayed: "all",
        },
        keyword: "observant",
      },
    },
  ],
});

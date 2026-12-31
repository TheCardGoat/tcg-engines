import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/clarity-defender-of-all.generated.ts";

export const ClarityDefenderOfAll = defineCard(acPrintedCard, {
  otherFaceId: "ac-ac5-001",
  startingFaceId: "ac-ac5-061",
  abilities: [
    {
      kind: "activated",
      text: "Discard a card to flip from Defender once a turn.",
      phase: "primary",
      oncePerTurn: true,
      oncePerTurnKey: "clarity-flip",
      condition: {
        type: "allOf",
        conditions: [
          {
            type: "contenderHealth",
            controller: "friendly",
            comparison: { operator: "lte", value: 20 },
          },
          {
            type: "cardCount",
            target: { type: "card", zones: ["hand"], controller: "friendly" },
            comparison: { operator: "gte", value: 1 },
          },
        ],
      },
      effects: [
        { type: "discard", controller: "friendly", amount: 1 },
        {
          type: "conditional",
          condition: { type: "discardedCountAtLeast", value: 1 },
          then: [{ type: "flipContender", controller: "friendly" }],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Gain one health for the first non-Clash card played each turn.",
      trigger: { event: "cardPlayed", firstNonClashThisTurn: true },
      observer: { controller: "friendly" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Draw when flipped to the starting face.",
      trigger: { event: "contenderFlipped" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "At 15 or below, Foretell two on the first health gain of your turn.",
      healthThreshold: 15,
      trigger: { event: "contenderGainedHealth", firstThisTurn: true },
      condition: { type: "activeTurn", owner: "friendly" },
      effects: [{ type: "foretell", amount: 2 }],
    },
  ],
});

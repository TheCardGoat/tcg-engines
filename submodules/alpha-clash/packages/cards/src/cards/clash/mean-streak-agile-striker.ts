//
// Mean-Streak, Agile Striker (ac-ac3-094) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-agile-striker.generated.ts";

export const MeanStreakAgileStriker = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "If there are three or more Streak Counters among Clash cards you control, this card gets +1/+1.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          hasCounter: "streak",
        },
        comparison: { operator: "gte", value: 3 },
      },
      statMod: {
        target: { type: "self" },
        attack: 1,
        defense: 1,
      },
    },
  ],
});

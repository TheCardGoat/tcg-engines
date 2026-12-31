//
// Mean-Streak, Swift Sentry (ac-ac4-103) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-swift-sentry.generated.ts";

export const MeanStreakSwiftSentry = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "If the Portal is open, this card gets Superspeed.",
      condition: { type: "portal", open: true },
      grantKeyword: { target: { type: "self" }, keyword: "superspeed" },
    },
    {
      kind: "static",
      text: "If the Portal is closed, this card gets Interception.",
      condition: { type: "portal", open: false },
      grantKeyword: { target: { type: "self" }, keyword: "interception" },
    },
    {
      kind: "static",
      text: "If this card has one or more Streak Counters, it gets +1/+1.",
      condition: {
        type: "counterCount",
        counter: "streak",
        comparison: { operator: "gte", value: 1 },
      },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
    },
  ],
});

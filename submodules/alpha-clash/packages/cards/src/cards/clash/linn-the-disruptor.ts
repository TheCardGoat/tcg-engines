//
// LINN, the Disruptor (ac-ac3-091) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/linn-the-disruptor.generated.ts";

export const LinnTheDisruptor = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "If an opponent has ten or more cards in their Oblivion, this card gets Flight.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "opponent",
          zones: ["oblivion"],
        },
        comparison: {
          operator: "gte",
          value: 10,
        },
      },
      grantKeyword: {
        target: {
          type: "self",
        },
        keyword: "flight",
      },
    },
  ],
});

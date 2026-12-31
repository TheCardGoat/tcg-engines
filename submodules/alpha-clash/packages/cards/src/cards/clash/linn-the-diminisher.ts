//
// LINN, the Diminisher (ac-ac4-102) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/linn-the-diminisher.generated.ts";

export const LinnTheDiminisher = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Target player diminishes one card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "diminish",
          controller: "opponent",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "Target player diminishes one card.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "diminish",
          controller: "opponent",
          amount: 1,
        },
      ],
    },
  ],
});

//
// Plasmax (ac-ac1-081) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/plasmax.generated.ts";

export const Plasmax = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [
    {
      kind: "triggered",
      text: "Ready up to two cards in your Resource Zone.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "ready",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["resource"],
            limit: 2,
          },
        },
      ],
    },
  ],
});

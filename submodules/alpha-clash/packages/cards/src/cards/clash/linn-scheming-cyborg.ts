//
// LINN, Scheming Cyborg (ac-ac4-100) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/linn-scheming-cyborg.generated.ts";

export const LinnSchemingCyborg = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Whenever an opponent diminishes one or more cards, if the Portal is closed, you may draw one card. This effect triggers only once per turn.",
      trigger: { event: "diminished" },
      observer: { controller: "opponent" },
      condition: { type: "portal", open: false },
      oncePerTurn: true,
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});

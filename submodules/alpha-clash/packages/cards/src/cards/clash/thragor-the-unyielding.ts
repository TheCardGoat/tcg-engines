//
// Thragor, the Unyielding (ac-ac6-024) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/thragor-the-unyielding.generated.ts";

export const ThragorTheUnyielding = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Discard a card.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "discard",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});

//
// Ballistic Shield (ac-ac4-024) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/ballistic-shield.generated.ts";

export const BallisticShield = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Attached Clash card gets Safeguard.",
      grantKeyword: {
        target: {
          type: "self",
        },
        keyword: "safeguard",
      },
    },
  ],
});

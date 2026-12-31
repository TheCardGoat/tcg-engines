//
// Bronze Bracer Shield (ac-ac6-026) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/bronze-bracer-shield.generated.ts";

export const BronzeBracerShield = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive",
    },
    {
      kind: "unparsed",
      text: "Whenever your Contender attacks, you may engage this card. If you do, your Contender gets +1/+1 until the end of the clash.",
    },
  ],
});

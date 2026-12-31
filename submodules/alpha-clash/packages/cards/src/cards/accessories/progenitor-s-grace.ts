//
// Progenitor's Grace (ac-ac6-093) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/progenitor-s-grace.generated.ts";

export const ProgenitorSGrace = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive, [Savior Symbol]",
    },
    {
      kind: "unparsed",
      text: "Whenever a Clash card you control is defeated, engage this card. If you do, target Contender gains one health.",
    },
  ],
});

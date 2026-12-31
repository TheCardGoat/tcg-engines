//
// Cao Ling, Searching (ac-tp1-014) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cao-ling-searching.generated.ts";

export const CaoLingSearching = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Flip target face-down card you don't control. If that card is a Clash card, this card gets +1/+1 until end of turn. If it is a non-Clash card, you may discard a card. If you do, send that card to Oblivion.",
    },
  ],
});

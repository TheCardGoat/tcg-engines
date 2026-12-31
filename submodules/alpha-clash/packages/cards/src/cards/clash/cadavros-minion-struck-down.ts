//
// Cadavros' Minion, Struck Down (ac-ac7-049) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cadavros-minion-struck-down.generated.ts";

export const CadavrosMinionStruckDown = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "When a Clash card you don't control is defeated, you may pay GG. If you do, that card's controller's Contender loses two health.",
    },
    {
      kind: "unparsed",
      text: "Choose one --\n- Draw a card.\n- Put target [Discarded Symbol] Clash card in your Oblivion with an initial resource cost less than or equal to your resource count into your hand.",
    },
  ],
});

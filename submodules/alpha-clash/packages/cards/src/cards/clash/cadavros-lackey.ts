//
// Cadavros' Lackey (ac-ac7-047) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cadavros-lackey.generated.ts";

export const CadavrosLackey = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Savior]",
    },
    {
      kind: "unparsed",
      text: "If this card was discarded by a Contender's effect, diminish one card and put this card into your hand.",
    },
    {
      kind: "unparsed",
      text: "Send another (Discarded symbol) Clash card you control to Oblivion. All Contenders lose health equal to that card's initial attack power.",
    },
  ],
});

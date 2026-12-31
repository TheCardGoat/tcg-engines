//
// Thragor, Fortified (ac-ac6-019) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/thragor-fortified.generated.ts";

export const ThragorFortified = defineCard(acPrintedCard, {
  keywords: ["breakthrough"],
  abilities: [
    {
      kind: "unparsed",
      text: "Breakthrough",
    },
    {
      kind: "unparsed",
      text: "Send two non-token Clash cards you control to Oblivion. If you don't, send this card to Oblivion.\nThis card cannot attack Contenders.",
    },
    {
      kind: "unparsed",
      text: "If this card is the only Clash card you control, ready this card. This effect triggers only once per turn.",
    },
  ],
});

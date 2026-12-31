//
// Thragor, Overwhelming Colossus (ac-ac6-020) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/thragor-overwhelming-colossus.generated.ts";

export const ThragorOverwhelmingColossus = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "While you control less Clash cards than any opponent, this card gets Breakthrough.",
    },
    {
      kind: "unparsed",
      text: "If you don't control a [Cadavros], this card gets Observant.",
    },
  ],
});

//
// Paul (ac-tp1-002) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/paul.generated.ts";

export const Paul = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "The first time a card you control obstructs each turn, target Contender gains two health.",
    },
  ],
});

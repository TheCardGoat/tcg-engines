//
// Evelon (ac-ac6-074) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/evelon.generated.ts";

export const Evelon = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "During each players' Ready Step, that player chooses a Clash card they control and that card can't ready this turn.",
    },
    {
      kind: "unparsed",
      text: "You may draw a card.",
    },
  ],
});

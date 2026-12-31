//
// Anzudak's Lair (ac-ac6-137) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/anzudak-s-lair.generated.ts";

export const AnzudakSLair = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "The first non-Ambush Trap you would activate each turn costs R less.",
    },
    {
      kind: "unparsed",
      text: "You may draw a card.",
    },
  ],
});

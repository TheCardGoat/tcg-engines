//
// Synthoria (ac-ac7-042) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/synthoria.generated.ts";

export const Synthoria = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Create one 0/1 green Synthorian Clash token.\nWhen this card leaves play, create one 0/1 green Synthorian Clash token.\nWhile you control a [Harmonisworn], Synthorian tokens get +1/+0.\nWhile you control an [Amalgamight], Synthorian tokens get +0/+1.",
    },
  ],
});

//
// Reckless Abandon (ac-ac5-138) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/reckless-abandon.generated.ts";

export const RecklessAbandon = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "At the start of your turn, banish the top card of your deck. You may play that card until the end of your turn. That card costs one less resource of the color of your Contender to play.",
    },
  ],
});

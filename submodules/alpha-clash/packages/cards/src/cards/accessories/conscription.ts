//
// Conscription (ac-ac4-137) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/conscription.generated.ts";

export const Conscription = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Once per turn, during your Primary Phase, you may pay RR and roll a d6. If you do, reveal the top X cards of your deck, where X is equal to the number you rolled. You may put any number of [Alpha Hunter symbol] Clash cards revealed this way into play engaged, then put the remaining cards on the bottom of your deck in any order and send this card to Oblivion.",
    },
  ],
});

//
// Death's Crown (ac-ac5-022) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/death-s-crown.generated.ts";

export const DeathSCrown = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "During your Primary Phase, you may send this card to Oblivion. If you do, shuffle three different named Clash cards from your Olbivion back into your deck.",
    },
  ],
});

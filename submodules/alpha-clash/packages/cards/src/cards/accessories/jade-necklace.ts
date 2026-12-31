//
// Jade Necklace (ac-ac5-081) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/jade-necklace.generated.ts";

export const JadeNecklace = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive During your Primary Phase, you may engage this card. If you do, return target attached Weapon you control to your hand. Then you may put a Weapon from your hand into play with an initial resource cost less than or equal to the card returned to your hand. Counter - Attack: You may send this card to your Oblivion. If you do, you may attach a Weapon to target [Rogue symbol] Clash card you control without paying its attach cost.",
    },
  ],
});

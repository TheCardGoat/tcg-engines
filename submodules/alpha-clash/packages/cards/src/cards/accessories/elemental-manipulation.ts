//
// Elemental Manipulation (ac-ac6-060) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/elemental-manipulation.generated.ts";

export const ElementalManipulation = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive",
    },
    {
      kind: "unparsed",
      text: "Engage: The next time you deal non-clash damage this turn, it deals that much damage plus one.",
    },
    {
      kind: "unparsed",
      text: "When this card leaves play, your Contender loses one health.",
    },
  ],
});

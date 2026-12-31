//
// Embrace the Darkness (ac-ac4-020) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/embrace-the-darkness.generated.ts";

export const EmbraceTheDarkness = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Opponents' cards you play cost one less resource of any color.",
    },
    {
      kind: "unparsed",
      text: "During your Primary Phase, you may engage this card.",
    },
    {
      kind: "unparsed",
      text: "If you do, the next B you engage counts as a W instead.",
    },
  ],
});

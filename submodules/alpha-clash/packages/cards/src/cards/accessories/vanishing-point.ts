//
// Vanishing Point (ac-ac7-130) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/vanishing-point.generated.ts";

export const VanishingPoint = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Sentinel Symbol], Exclusive",
    },
    {
      kind: "unparsed",
      text: "Your Contender gets +1/+1 until end of turn.\nWhen a [Progenitor Symbol] card leaves play, you may send this card to Oblivion. If you do, draw a card.",
    },
  ],
});

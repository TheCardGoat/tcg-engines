//
// Drak'aroth (ac-ac6-138) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/drak-aroth.generated.ts";

export const DrakAroth = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Dragon Symbol] Contenders you control get +0/+1.",
    },
    {
      kind: "unparsed",
      text: "When this card would leave play, you may discard a [Dragon Symbol] Clash card. If you do, you may put a Trap card from your Oblivion into your hand.",
    },
  ],
});

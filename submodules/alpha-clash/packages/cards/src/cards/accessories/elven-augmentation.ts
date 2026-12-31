//
// Elven Augmentation (ac-ac7-163) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/elven-augmentation.generated.ts";

export const ElvenAugmentation = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Mecha Dralia] Clash cards get +1/+1 until end of turn.\nWhen you play a Basic Action, you may pay RRR. If you do, copy that effect.",
    },
  ],
});

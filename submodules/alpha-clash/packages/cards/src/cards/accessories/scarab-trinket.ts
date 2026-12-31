//
// Scarab Trinket (ac-ac6-126) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/scarab-trinket.generated.ts";

export const ScarabTrinket = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Target Clash card you don't control gets -1/-0 until end of turn.\nWhenever an effect of a non-Ambush Trap card is resolved, you may engage this card. If you do, put an additional counter on target card of the same type as one that already exists on it.",
    },
  ],
});

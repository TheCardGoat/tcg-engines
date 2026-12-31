//
// Clarity's Car (ac-ac5-080) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/clarity-s-car.generated.ts";

export const ClaritySCar = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Earth] Clash cards you control get +1/+0 while obstructing. If you would diminish any number of cards, diminish that many cards minus one.",
    },
  ],
});

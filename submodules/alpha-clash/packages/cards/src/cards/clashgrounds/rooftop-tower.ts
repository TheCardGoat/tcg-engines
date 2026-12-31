//
// Rooftop Tower (ac-ac4-090) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/rooftop-tower.generated.ts";

export const RooftopTower = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Clash cards you play from anywhere other than your hand cost U less to play.",
      playCostReduction: {
        target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
        fromOutsideHand: true,
        amount: 1,
        color: "blue",
      },
    },
  ],
});

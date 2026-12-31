//
// Magnate, Charging Up (ac-ac1-046) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/magnate-charging-up.generated.ts";

export const MagnateChargingUp = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        chosen: true,
      },
      attack: 2,
      defense: 0,
      duration: "endOfTurn",
    },
  ],
});

//
// Magnate's Plan (ac-ac1-042) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/magnate-s-plan.generated.ts";

export const MagnateSPlan = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        controller: "any",
        cardTypes: ["accessory"],
        chosen: true,
      },
    },
  ],
});

//
// Clarity's Plan (ac-ac2-069) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/clarity-s-plan.generated.ts";

export const ClaritySPlan = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        chosen: true,
      },
      attack: 1,
      defense: 2,
      duration: "endOfTurn",
    },
  ],
});

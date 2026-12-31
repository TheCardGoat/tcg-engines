//
// Deliverance (ac-ac2-070) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/deliverance.generated.ts";

export const Deliverance = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        controller: "any",
        cardTypes: ["clash"],
        chosen: true,
      },
    },
  ],
});

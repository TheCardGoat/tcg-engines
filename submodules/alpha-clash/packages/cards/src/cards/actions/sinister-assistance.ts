//
// Sinister Assistance (ac-ac1-045) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/sinister-assistance.generated.ts";

export const SinisterAssistance = defineCard(acPrintedCard, {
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

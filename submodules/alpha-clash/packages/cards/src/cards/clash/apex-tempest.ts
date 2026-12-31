//
// Apex, Tempest (ac-ac3-088) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/apex-tempest.generated.ts";

export const ApexTempest = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may engage target Clash card you don't control.",
      trigger: {
        event: "defeated",
      },
      optional: true,
      effects: [
        {
          type: "engage",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
  ],
});

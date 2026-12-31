//
// Apex, Swift Fighter (ac-ac2-079) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/apex-swift-fighter.generated.ts";

export const ApexSwiftFighter = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may engage target Clash card.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "engage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
  ],
});

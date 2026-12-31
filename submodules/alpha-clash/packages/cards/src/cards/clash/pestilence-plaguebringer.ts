//
// Pestilence, Plaguebringer (ac-ac3-042) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-plaguebringer.generated.ts";

export const PestilencePlaguebringer = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Target Clash card gets -3/-3 until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            chosen: true,
          },
          attack: -3,
          defense: -3,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});

//
// Magnate, Patient Villain (ac-ac4-045) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-patient-villain.generated.ts";

export const MagnatePatientVillain = defineCard(acPrintedCard, {
  keywords: ["observant"],
  abilities: [
    {
      kind: "triggered",
      text: "Target opponent draws one card. If the Portal is closed, this card gets +2/+2.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "draw",
          controller: "opponent",
          amount: 1,
        },
        {
          type: "conditional",
          condition: {
            type: "portal",
            open: false,
          },
          then: [
            {
              type: "modifyStats",
              target: {
                type: "self",
              },
              attack: 2,
              defense: 2,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});

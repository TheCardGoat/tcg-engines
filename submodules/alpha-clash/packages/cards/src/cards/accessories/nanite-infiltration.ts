//
// Nanite Infiltration (ac-ac4-109) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/nanite-infiltration.generated.ts";

export const NaniteInfiltration = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: 'Attached Clash card gets, "Trigger - Attack: Each player diminishes one card."',
      grantAbility: {
        target: {
          type: "self",
        },
        ability: {
          kind: "triggered",
          text: "Each player diminishes one card.",
          trigger: {
            event: "attackDeclared",
          },
          condition: {
            type: "isAttacker",
          },
          effects: [
            {
              type: "diminish",
              controller: "any",
              amount: 1,
            },
          ],
        },
      },
    },
  ],
});

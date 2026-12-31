//
// Restoring Presence (ac-ac4-082) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/restoring-presence.generated.ts";

export const RestoringPresence = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: 'Attached Clash card gets, "Trigger - Obstruct: Your Contender gains two health."',
      grantAbility: {
        target: {
          type: "self",
        },
        ability: {
          kind: "triggered",
          text: "Your Contender gains two health.",
          trigger: {
            event: "obstructDeclared",
          },
          condition: {
            type: "isObstructor",
          },
          effects: [
            {
              type: "gainHealth",
              controller: "friendly",
              amount: 2,
            },
          ],
        },
      },
    },
  ],
});

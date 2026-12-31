//
// Skullpiercer (ac-ac5-111) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/skullpiercer.generated.ts";

export const Skullpiercer = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: 'Attached card gets, "Trigger - Attack: This card gets +1/+0 until end of turn."',
      grantAbility: {
        target: {
          type: "self",
        },
        ability: {
          kind: "triggered",
          text: "This card gets +1/+0 until end of turn.",
          trigger: {
            event: "attackDeclared",
          },
          condition: {
            type: "isAttacker",
          },
          effects: [
            {
              type: "modifyStats",
              target: {
                type: "self",
              },
              attack: 1,
              defense: 0,
              duration: "endOfTurn",
            },
          ],
        },
      },
    },
  ],
});

//
// Fire Mace (ac-ac4-054) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/fire-mace.generated.ts";

export const FireMace = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: 'The attached Contender gets, "Trigger - Attack: This card gets +1/+0 until end of turn."',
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
    {
      kind: "static",
      text: 'The attached Contender gets, "Trigger - Victory: All Clash cards you control get +1/+0 until end of turn."',
      grantAbility: {
        target: {
          type: "self",
        },
        ability: {
          kind: "triggered",
          text: "All Clash cards you control get +1/+0 until end of turn.",
          trigger: {
            event: "victory",
          },
          effects: [
            {
              type: "modifyStats",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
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

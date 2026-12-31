//
// Mozzarella Sticks (ac-ac5-143) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/mozzarella-sticks.generated.ts";

export const MozzarellaSticks = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: 'Attached Clash card gets, "Trigger - Obstruct: Attached Clash card gets +0/+2 until end of this clash."',
      grantAbility: {
        target: {
          type: "self",
        },
        ability: {
          kind: "triggered",
          text: "Attached Clash card gets +0/+2 until end of this clash.",
          trigger: {
            event: "obstructDeclared",
          },
          condition: {
            type: "isObstructor",
          },
          effects: [
            {
              type: "modifyStats",
              target: {
                type: "self",
              },
              attack: 0,
              defense: 2,
              duration: "endOfClash",
            },
          ],
        },
      },
    },
    {
      kind: "triggered",
      text: "When this card attaches to a Clash card for the first time each turn, your Contender gains one health.",
      trigger: {
        event: "attached",
      },
      oncePerTurn: true,
      effects: [
        {
          type: "gainHealth",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});

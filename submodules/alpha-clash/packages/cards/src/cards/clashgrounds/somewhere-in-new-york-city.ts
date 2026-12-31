//
// Somewhere in New York City (ac-ac2-077) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/somewhere-in-new-york-city.generated.ts";

export const SomewhereInNewYorkCity = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: '(Alpha symbol) Clash cards get, "Trigger - Obstruct: This card gets +0/+1 until end of turn."',
      grantAbility: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha"],
        },
        ability: {
          kind: "triggered",
          text: "This card gets +0/+1 until end of turn.",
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
              defense: 1,
              duration: "endOfTurn",
            },
          ],
        },
      },
    },
  ],
});

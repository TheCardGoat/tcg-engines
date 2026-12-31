//
// Field of Battle (ac-ac5-003) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/field-of-battle.generated.ts";

export const FieldOfBattle = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Clash cards get Close Combat.",
      grantKeyword: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
        },
        keyword: "close-combat",
      },
    },
    {
      kind: "static",
      text: 'Clash cards you control get, "Trigger - Victory: You may send target Clash card to Oblivion."',
      grantAbility: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
        },
        ability: {
          kind: "triggered",
          text: "You may send target Clash card to Oblivion.",
          trigger: {
            event: "victory",
          },
          optional: true,
          effects: [
            {
              type: "sendToOblivion",
              target: {
                type: "card",
                controller: "any",
                cardTypes: ["clash"],
                chosen: true,
              },
            },
          ],
        },
      },
    },
  ],
});

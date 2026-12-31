//
// Spoils of War (ac-ac3-129) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/spoils-of-war.generated.ts";

export const SpoilsOfWar = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When a Clash token you control defeats a Clash card, you may send this Relic to Oblivion. If you do, target Clash card you control gets +2/+2 until end of turn.",
      trigger: {
        event: "victory",
      },
      observer: {
        controller: "friendly",
        tokenOnly: true,
      },
      optional: true,
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "self",
          },
        },
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            chosen: true,
          },
          attack: 2,
          defense: 2,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});

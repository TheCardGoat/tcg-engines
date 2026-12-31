//
// Machina, Preparing to Fight (ac-ac4-125) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/machina-preparing-to-fight.generated.ts";

export const MachinaPreparingToFight = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may send this card to Oblivion. If you do, ready target red Contender.",
      trigger: {
        event: "victory",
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
          type: "ready",
          target: {
            type: "contender",
            controller: "any",
            colors: ["red"],
          },
        },
      ],
    },
  ],
});

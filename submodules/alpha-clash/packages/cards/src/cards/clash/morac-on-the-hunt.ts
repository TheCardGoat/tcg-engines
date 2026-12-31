//
// Morac, on the Hunt (ac-ac1-022) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/morac-on-the-hunt.generated.ts";

export const MoracOnTheHunt = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may send target Clashground with an initial resource cost of three or less to Oblivion.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clashground"],
            zones: ["clashground"],
            costAtMost: 3,
            chosen: true,
          },
        },
      ],
    },
  ],
});

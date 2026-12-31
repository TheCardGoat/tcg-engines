//
// Clarity, Silent Assassin (ac-ac4-068) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-silent-assassin.generated.ts";

export const ClaritySilentAssassin = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: If the Portal is closed, you may engage this card. If you do, send target engaged Clash card with an attack power of five or more to Oblivion.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "conditional",
          condition: {
            type: "portal",
            open: false,
          },
          then: [
            {
              type: "engage",
              target: {
                type: "self",
              },
            },
            {
              type: "sendToOblivion",
              target: {
                type: "card",
                controller: "any",
                cardTypes: ["clash"],
                status: "engaged",
                attackAtLeast: 5,
                chosen: true,
              },
            },
          ],
        },
      ],
    },
  ],
});

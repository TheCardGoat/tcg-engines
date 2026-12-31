//
// Pestilence, the Infectious (ac-db1-054) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-the-infectious.generated.ts";

export const PestilenceTheInfectious = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Target Clash card gets -2/-2 until end of turn. If the Portal is closed, you discard one card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "effectGroup",
          effects: [
            {
              type: "modifyStats",
              target: {
                type: "card",
                controller: "any",
                cardTypes: ["clash"],
                chosen: true,
              },
              attack: -2,
              defense: -2,
              duration: "endOfTurn",
            },
            {
              type: "conditional",
              condition: {
                type: "portal",
                open: false,
              },
              then: [
                {
                  type: "discard",
                  controller: "friendly",
                  amount: 1,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});

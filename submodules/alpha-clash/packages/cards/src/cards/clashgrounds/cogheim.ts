//
// Cogheim (ac-ac6-004) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/cogheim.generated.ts";

export const Cogheim = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: 'Clash cards get, "Trigger - Defeat: Diminish one card".',
      grantAbility: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
        },
        ability: {
          kind: "triggered",
          text: "Diminish one card.",
          trigger: {
            event: "defeated",
          },
          effects: [
            {
              type: "diminish",
              controller: "friendly",
              amount: 1,
            },
          ],
        },
      },
    },
    {
      kind: "triggered",
      text: "You may draw a card.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "draw",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});

//
// Inside Nothingness (ac-ac7-003) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/inside-nothingness.generated.ts";

export const InsideNothingness = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Draw a card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "static",
      text:
        'Clash cards with Daunting get +2/+0 and, "Trigger - Defeat: ' +
        'Target opponent discards a card".',
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          keywords: ["daunting"],
        },
        attack: 2,
      },
      grantAbility: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          keywords: ["daunting"],
        },
        ability: {
          kind: "triggered",
          text: "Trigger - Defeat: Target opponent discards a card.",
          trigger: {
            event: "defeated",
          },
          effects: [
            {
              type: "discard",
              controller: "opponent",
              amount: 1,
            },
          ],
        },
      },
    },
  ],
});

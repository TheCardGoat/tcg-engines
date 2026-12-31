//
// Windhoof, on the Offensive (ac-ac6-086) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof-on-the-offensive.generated.ts";

export const WindhoofOnTheOffensive = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Put a card with [Arrow] in its name from your Oblivion to your hand.",
      trigger: {
        event: "victory",
      },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            nameIncludes: "Arrow",
            zones: ["oblivion"],
          },
          destination: "hand",
          amount: 1,
        },
      ],
    },
  ],
});

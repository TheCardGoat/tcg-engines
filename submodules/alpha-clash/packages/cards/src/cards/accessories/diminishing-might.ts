//
// Diminishing Might (ac-ac4-110) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/diminishing-might.generated.ts";

export const DiminishingMight = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may ready up to one card in your Resource Zone.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "ready",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["resource"],
            status: "engaged",
            limit: 1,
          },
        },
      ],
    },
  ],
});

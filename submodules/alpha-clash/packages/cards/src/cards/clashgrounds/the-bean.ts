//
// The Bean (ac-ac5-036) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/the-bean.generated.ts";

export const TheBean = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "distract",
          target: {
            type: "card",
            controller: "opponent",
            zones: ["clash"],
            cardTypes: ["clash"],
            status: "ready",
            chosen: true,
          },
        },
      ],
      text: "Distract target ready Clash card you don't control. (That Clash card cannot obstruct the next attack this turn.)",
    },
  ],
});

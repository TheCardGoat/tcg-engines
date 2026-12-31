//
// Colonel Edwards, Force Multiplier (ac-ac3-005) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/colonel-edwards-force-multiplier.generated.ts";

export const ColonelEdwardsForceMultiplier = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Choose another target (Alpha Hunter symbol) Clash card you control. That card gets +1/+2 until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            affiliations: ["alpha-hunter"],
            excludeSelf: true,
            chosen: true,
          },
          attack: 1,
          defense: 2,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});

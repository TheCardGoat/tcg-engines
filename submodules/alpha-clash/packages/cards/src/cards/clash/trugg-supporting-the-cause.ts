//
// Trugg, Supporting the Cause (ac-ac3-015) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/trugg-supporting-the-cause.generated.ts";

export const TruggSupportingTheCause = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  abilities: [
    {
      kind: "triggered",
      text: "If the Portal is open, each of up to two target [Discarded symbol] Clash cards you control get +1/+0 until end of turn.",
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
            chosen: true,
          },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});

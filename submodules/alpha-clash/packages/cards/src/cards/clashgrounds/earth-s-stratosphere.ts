//
// Earth's Stratosphere (ac-ac4-061) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/earth-s-stratosphere.generated.ts";

export const EarthSStratosphere = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Target Harbinger Clash card you control gets +X/+0 until end of turn, where X is the number of attacks you've declared this turn.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            cardTypes: ["clash"],
            controller: "friendly",
            zones: ["clash"],
            affiliations: ["harbinger"],
            chosen: true,
          },
          attack: { type: "attacksDeclaredThisTurn" },
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "static",
      text: "While the Portal is open, Clash cards cost one additional resource of any color to play.",
      condition: { type: "portal", open: true },
      playCostIncrease: {
        target: { type: "card", controller: "any", cardTypes: ["clash"] },
        amount: 1,
      },
    },
  ],
});

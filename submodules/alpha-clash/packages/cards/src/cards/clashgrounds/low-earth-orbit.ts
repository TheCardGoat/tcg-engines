//
// Low Earth Orbit (ac-ac2-025) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/low-earth-orbit.generated.ts";

export const LowEarthOrbit = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: If the Portal is open, target Clash card gets -1/-1 until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      condition: {
        type: "portal",
        open: true,
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            cardTypes: ["clash"],
            chosen: true,
          },
          attack: -1,
          defense: -1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "static",
      text: "The Portal costs one less resource of any color to activate.",
      portalCostReduction: 1,
    },
  ],
});

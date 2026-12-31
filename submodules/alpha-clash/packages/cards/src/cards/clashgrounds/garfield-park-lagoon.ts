//
// Garfield Park Lagoon (ac-ac1-072) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/garfield-park-lagoon.generated.ts";

export const GarfieldParkLagoon = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "(Alpha symbol) Clash cards get +1/+0.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha"],
        },
        attack: 1,
        defense: 0,
      },
    },
    {
      kind: "triggered",
      text: "Each player draws one card, then discards one card",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "draw",
          controller: "any",
          amount: 1,
        },
        {
          type: "discard",
          controller: "any",
          amount: 1,
        },
      ],
    },
  ],
});

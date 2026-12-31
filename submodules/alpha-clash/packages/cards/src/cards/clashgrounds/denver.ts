//
// Denver (ac-ac1-001) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/denver.generated.ts";

export const Denver = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "(Alpha Hunter symbol) and (Rogue symbol) Clash cards get +1/+0.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha-hunter", "rogue"],
        },
        attack: 1,
        defense: 0,
      },
    },
    {
      kind: "triggered",
      text: "You may draw two cards, then discard one card.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "draw",
          controller: "friendly",
          amount: 2,
        },
        {
          type: "discard",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});

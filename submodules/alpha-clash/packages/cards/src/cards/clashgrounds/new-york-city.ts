//
// New York City (ac-ac1-026) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/new-york-city.generated.ts";

export const NewYorkCity = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "(Alpha symbol) Clash cards get +2/+0 and Flight.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha"],
        },
        attack: 2,
        defense: 0,
      },
      grantKeyword: {
        target: { type: "card", controller: "any", cardTypes: ["clash"], affiliations: ["alpha"] },
        keyword: "flight",
      },
    },
    {
      kind: "triggered",
      text: "You draw one card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "draw",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});

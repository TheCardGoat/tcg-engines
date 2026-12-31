//
// Detroit (ac-ac1-048) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/detroit.generated.ts";

export const Detroit = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "(Rogue symbol) Clash cards get +0/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["rogue"],
        },
        attack: 0,
        defense: 1,
      },
    },
    {
      kind: "triggered",
      text: "Each player may reveal the top three cards of their deck. If they do, they may put a non-Clash card with an initial resource cost of three or less from among them into their hand.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "tutor",
          controller: "any",
          target: {
            type: "card",
            controller: "any",
            costAtMost: 3,
            excludeSelf: true,
            zones: ["deck"],
          },
          destination: "hand",
          amount: 1,
        },
      ],
    },
  ],
});

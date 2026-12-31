//
// Clarity, Fortifying (ac-ac4-066) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-fortifying.generated.ts";

export const ClarityFortifying = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Until end of turn, target [Rogue symbol] Clash card you control gets +0/+X, where X is equal to the number of cards in target opponent's hand.",
      trigger: {
        event: "obstructDeclared",
      },
      condition: { type: "isObstructor" },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            affiliations: ["rogue"],
            chosen: true,
          },
          defense: {
            type: "count",
            target: {
              type: "card",
              controller: "opponent",
              zones: ["hand"],
            },
          },
          duration: "endOfTurn",
        },
      ],
    },
  ],
});

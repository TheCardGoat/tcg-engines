//
// The Wastelands (ac-ac2-027) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/the-wastelands.generated.ts";

export const TheWastelands = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Once per turn, during your Primary Phase, you may return target Clash card you control with an initial resource cost of four or less to your hand.",
      oncePerTurn: true,
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            costAtMost: 4,
            zones: ["clash"],
            chosen: true,
          },
          destination: "hand",
          amount: 1,
        },
      ],
    },
    {
      kind: "static",
      text: "[Pestilence] Clash cards get +0/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          nameIncludes: "Pestilence",
        },
        defense: 1,
      },
    },
  ],
});

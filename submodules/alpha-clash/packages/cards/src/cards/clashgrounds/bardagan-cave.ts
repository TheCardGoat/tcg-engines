//
// Bardagan Cave (ac-ac6-041) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/bardagan-cave.generated.ts";

export const BardaganCave = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "[Bardaga] Clash cards get +0/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          planets: ["Bardaga"],
          zones: ["clash"],
        },
        attack: 0,
        defense: 1,
      },
    },
    {
      kind: "triggered",
      text: "Draw a card.",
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
    {
      kind: "triggered",
      text: "When this card would leave play, you may activate the Portal.",
      trigger: {
        event: "leavesPlay",
      },
      optional: true,
      effects: [
        {
          type: "activatePortal",
        },
      ],
    },
  ],
});

//
// LINN's Battlescape (ac-ac3-086) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/linn-s-battlescape.generated.ts";

export const LinnSBattlescape = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Target player diminishes two cards.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "diminish",
          controller: "friendly",
          amount: 2,
        },
      ],
    },
    {
      kind: "static",
      text: "Clash cards with one or more Bounty Counters get -2/-0.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          hasCounter: "bounty",
        },
        attack: -2,
        defense: 0,
      },
    },
  ],
});

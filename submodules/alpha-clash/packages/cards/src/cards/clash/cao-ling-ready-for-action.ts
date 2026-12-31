//
// Cao Ling, Ready for Action (ac-ac4-065) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cao-ling-ready-for-action.generated.ts";

export const CaoLingReadyForAction = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "This card gets +1/+0 for each Weapon you control.",
      statMod: {
        target: { type: "self" },
        attack: {
          type: "count",
          times: 1,
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            zones: ["accessory", "clash"],
          },
        },
      },
    },
    {
      kind: "triggered",
      text: "Whenever you play an Accessory card, Clash cards you control get +0/+1 until end of turn.",
      trigger: { event: "cardPlayed" },
      observer: { controller: "friendly", cardTypes: ["accessory"] },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
          attack: 0,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});

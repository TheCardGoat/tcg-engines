//
// Shadowblade, Lying in Wait (ac-ac6-122) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-lying-in-wait.generated.ts";

export const ShadowbladeLyingInWait = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  abilities: [
    {
      kind: "triggered",
      text: "Whenever you play a Clash Buff, you may pay U. If you do, put this card into play from your Accessory Zone.",
      trigger: {
        event: "cardPlayed",
      },
      observer: {
        controller: "friendly",
        cardTypes: ["action"],
      },
      optional: true,
      cost: {
        kind: "resources",
        cost: {
          total: 1,
          pips: {
            blue: 1,
          },
        },
      },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nameIncludes: "Shadowblade, Lying in Wait",
            zones: ["accessory"],
          },
          destination: "clash",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "This card gets +1/+0 until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "self",
          },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});

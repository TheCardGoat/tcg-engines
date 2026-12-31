//
// Shadowblade, Ready for Payback (ac-ac6-123) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-ready-for-payback.generated.ts";

export const ShadowbladeReadyForPayback = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  abilities: [
    {
      kind: "triggered",
      text: "When a card with a Bounty Counter on it you don't control is sent to Oblivion, you may pay UU. If you do, you may put this card into play from your Accessory Zone.",
      trigger: {
        event: "leavesPlay",
      },
      observer: {
        controller: "opponent",
        hasCounter: "bounty",
      },
      optional: true,
      cost: {
        kind: "resources",
        cost: {
          total: 2,
          pips: {
            blue: 2,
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
            nameIncludes: "Shadowblade, Ready for Payback",
            zones: ["accessory"],
          },
          destination: "clash",
          amount: 1,
        },
      ],
    },
  ],
});

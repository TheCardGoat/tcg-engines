//
// Shadowblade, Enhanced Senses (ac-ac6-121) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-enhanced-senses.generated.ts";

export const ShadowbladeEnhancedSenses = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "This card gets +1/+0 for each Bounty Counter on Clash cards you don't control up to a maximum of +3/+0.",
      statMod: {
        target: {
          type: "self",
        },
        attack: {
          type: "count",
          counter: "bounty",
          max: 3,
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            zones: ["clash"],
            hasCounter: "bounty",
          },
        },
      },
    },
  ],
});

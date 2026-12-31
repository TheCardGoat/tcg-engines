//
// Shadowblade, Veilstrike (ac-ac7-127) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-veilstrike.generated.ts";

export const ShadowbladeVeilstrike = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  abilities: [
    {
      kind: "triggered",
      text: "When a Clash card deals clash damage to your Contender, flip this face-up and put this into play.",
      trigger: {
        event: "dealtClashDamage",
      },
      observer: {
        controller: "friendly",
      },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nameIncludes: "Shadowblade, Veilstrike",
            zones: ["accessory"],
          },
          destination: "clash",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "When a Clash card deals non-clash damage to your Contender, flip this face-up and put this into play.",
      trigger: {
        event: "dealtNonClashDamage",
      },
      observer: {
        controller: "friendly",
      },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nameIncludes: "Shadowblade, Veilstrike",
            zones: ["accessory"],
          },
          destination: "clash",
          amount: 1,
        },
      ],
    },
  ],
});

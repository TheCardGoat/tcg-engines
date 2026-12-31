//
// Shadowblade, Shrouded Hunter (ac-ac7-126) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-shrouded-hunter.generated.ts";

export const ShadowbladeShroudedHunter = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  abilities: [
    {
      kind: "triggered",
      text: "When an opponent's card deals clash damage to your Contender, you may pay UUU. If you do, flip this face-up and put this into play. Then put two Bounty Counters on target Clash card you don't control.",
      trigger: {
        event: "dealtClashDamage",
      },
      observer: {
        controller: "friendly",
      },
      optional: true,
      cost: {
        kind: "resources",
        cost: {
          total: 3,
          pips: {
            blue: 3,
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
            nameIncludes: "Shadowblade, Shrouded Hunter",
            zones: ["accessory"],
          },
          destination: "clash",
          amount: 1,
        },
        {
          type: "addCounters",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
          counter: "bounty",
          amount: 2,
        },
      ],
    },
    {
      kind: "triggered",
      text: "When an opponent's card deals non-clash damage to your Contender, you may pay UUU. If you do, flip this face-up and put this into play. Then put two Bounty Counters on target Clash card you don't control.",
      trigger: {
        event: "dealtNonClashDamage",
      },
      observer: {
        controller: "friendly",
      },
      optional: true,
      cost: {
        kind: "resources",
        cost: {
          total: 3,
          pips: {
            blue: 3,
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
            nameIncludes: "Shadowblade, Shrouded Hunter",
            zones: ["accessory"],
          },
          destination: "clash",
          amount: 1,
        },
        {
          type: "addCounters",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
          counter: "bounty",
          amount: 2,
        },
      ],
    },
  ],
});

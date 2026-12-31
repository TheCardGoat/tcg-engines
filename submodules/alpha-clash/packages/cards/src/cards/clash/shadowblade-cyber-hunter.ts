//
// Shadowblade, Cyber Hunter (ac-ac6-120) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-cyber-hunter.generated.ts";

export const ShadowbladeCyberHunter = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  abilities: [
    {
      kind: "triggered",
      text: "When your Contender deals clash damage to an opposing Contender, you may pay U. If you do, put this card into play from your Accessory Zone.",
      trigger: {
        event: "dealtClashDamageToContender",
      },
      observer: {
        controller: "friendly",
        cardTypes: ["contender"],
      },
      condition: { type: "selfInZone", zone: "accessory" },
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
          target: { type: "source" },
          destination: "clash",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "This card gets +1/+0 if an opposing Clash card has a Bounty Counter.",
      trigger: {
        event: "attackDeclared",
      },
      condition: {
        type: "isAttacker",
      },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "cardCount",
            target: {
              type: "card",
              controller: "opponent",
              cardTypes: ["clash"],
              zones: ["clash"],
              hasCounter: "bounty",
            },
            comparison: { operator: "gte", value: 1 },
          },
          then: [
            {
              type: "modifyStats",
              target: {
                type: "self",
              },
              attack: 1,
              defense: 0,
              duration: "endOfClash",
            },
          ],
        },
      ],
    },
  ],
});

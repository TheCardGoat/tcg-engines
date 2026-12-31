//
// Shadowblade, Bad Company (ac-ac6-119) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-bad-company.generated.ts";

export const ShadowbladeBadCompany = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  abilities: [
    {
      kind: "triggered",
      text: "When your Contender deals damage to an opposing Contender, you may pay UUUU. If you do, put this card into play from your Accessory Zone. Then you may put a [Shadowblade] Clash card with an initial resource cost of three or less from your hand into play.",
      trigger: {
        event: "dealtDamageToContender",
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
          total: 4,
          pips: {
            blue: 4,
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
        {
          type: "conditional",
          condition: {
            type: "cardCount",
            target: {
              type: "card",
              controller: "friendly",
              cardTypes: ["clash"],
              nameIncludes: "Shadowblade",
              costAtMost: 3,
              zones: ["hand"],
            },
            comparison: { operator: "gte", value: 1 },
          },
          then: [
            {
              type: "optional",
              prompt:
                "Put a Shadowblade Clash card with initial resource cost three or less from your hand into play?",
              effects: [
                {
                  type: "tutor",
                  controller: "friendly",
                  target: {
                    type: "card",
                    controller: "friendly",
                    cardTypes: ["clash"],
                    nameIncludes: "Shadowblade",
                    costAtMost: 3,
                    zones: ["hand"],
                  },
                  destination: "clash",
                  amount: 1,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});

import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-cyber-enforcer.generated.ts";
const opposing = {
  type: "card",
  zones: ["clash"],
  controller: "opponent",
  cardTypes: ["clash"],
  chosen: true,
} as const;
const armed = { ...opposing, hasAttachedWeapon: true } as const;
export const ShadowbladeCyberEnforcer = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  keywords: ["ambush"],
  abilities: [
    {
      kind: "triggered",
      text: "Ambush: When you attach a Weapon to a friendly card, you may pay U to put this into play.",
      trigger: { event: "attached" },
      observer: { controller: "friendly", subtypes: ["weapon"], attachedToFriendly: true },
      condition: { type: "setAmbush" },
      recheckConditionOnResolution: true,
      optional: true,
      cost: { kind: "resources", cost: { total: 1, pips: { blue: 1 } } },
      effects: [
        {
          type: "tutor",
          target: { type: "source" },
          controller: "friendly",
          destination: "clash",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Enter: Engage a cheap Clash card or engage and mark an armed one.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "chooseOne",
          prompt: "Which enemy should be engaged?",
          options: [
            {
              label: "Cost two or less",
              effects: [{ type: "engage", target: { ...opposing, costAtMost: 2 } }],
            },
            {
              label: "Armed with a Weapon",
              effects: [
                { type: "engage", target: armed },
                { type: "addCounters", target: armed, counter: "bounty", amount: 1 },
              ],
            },
          ],
        },
      ],
    },
  ],
});

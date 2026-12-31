import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/clarity-ready-for-trials.generated.ts";
export const ClarityReadyForTrials = defineCard(acPrintedCard, {
  symbols: ["destroyer"],
  abilities: [
    {
      kind: "static",
      text: "This Contender may attach two Contender Weapons.",
      healthThreshold: 25,
      contenderWeaponLimit: 2,
    },
    {
      kind: "triggered",
      text: "Trigger - Attack: Foretell two, then reveal the top card. Put it into hand or Oblivion; if Oblivion, gain its specific cost as attack, capped at three, for this clash.",
      healthThreshold: 25,
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "foretell",
          amount: 2,
          then: [
            {
              type: "revealTopChoice",
              binding: "revealed",
              take: [
                {
                  type: "tutor",
                  controller: "friendly",
                  target: { type: "bound", binding: "revealed" },
                  destination: "hand",
                },
              ],
              decline: [
                {
                  type: "tutor",
                  controller: "friendly",
                  target: { type: "bound", binding: "revealed" },
                  destination: "oblivion",
                },
                {
                  type: "modifyStats",
                  target: { type: "self" },
                  attack: {
                    type: "boundProperty",
                    binding: "revealed",
                    property: "specificResourceCost",
                    max: 3,
                  },
                  defense: 0,
                  duration: "endOfClash",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Challenge: Put a non-Unrivaled Clash costing three or less from your Oblivion on top of your deck.",
      healthThreshold: 15,
      trigger: { event: "dealtClashDamageToContender" },
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            cardTypes: ["clash"],
            costAtMost: 3,
            excludeKeywords: ["unrivaled"],
          },
          effects: [
            {
              type: "returnToDeckTop",
              target: {
                type: "card",
                controller: "friendly",
                zones: ["oblivion"],
                cardTypes: ["clash"],
                chosen: true,
              },
            },
          ],
        },
      ],
    },
  ],
});

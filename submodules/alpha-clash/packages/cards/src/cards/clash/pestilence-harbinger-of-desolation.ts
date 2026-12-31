import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-harbinger-of-desolation.generated.ts";

const marked = {
  type: "card",
  zones: ["contender", "clash", "accessory", "clashground"],
  controller: "friendly",
  hasCounter: "toxic",
} as const;
const chosen = { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true } as const;
export const PestilenceHarbingerOfDesolation = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "Enter. You may put a Toxic Counter on this, then one more on each friendly permanent that has one.",
      effects: [
        {
          type: "optional",
          prompt: "Add a Toxic Counter to Pestilence?",
          effects: [
            { type: "addCounters", target: { type: "source" }, counter: "toxic", amount: 1 },
          ],
        },
        {
          type: "selectCards",
          prompt: "Choose friendly permanents for another Toxic Counter",
          target: marked,
          min: 0,
          max: { type: "count", target: marked },
          then: [
            { type: "addCounters", target: { type: "selected" }, counter: "toxic", amount: 1 },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Friendly Pestilence Clash cards carrying Toxic Counters may move them to target permanent on Defeat.",
      grantAbility: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          characterName: "Pestilence",
          hasCounter: "toxic",
        },
        ability: {
          kind: "triggered",
          text: "Defeat. Move any number of Toxic Counters to target permanent.",
          trigger: { event: "defeated" },
          optional: true,
          effects: [
            {
              type: "chooseCount",
              prompt: "Move how many Toxic Counters?",
              controller: "friendly",
              max: { type: "counterTotal", target: { type: "source" }, counter: "toxic" },
              then: [
                {
                  type: "moveCounters",
                  counter: "toxic",
                  source: { type: "source" },
                  target: {
                    type: "card",
                    zones: ["clash", "contender", "accessory", "clashground"],
                    chosen: true,
                  },
                  amount: { type: "chosenCount" },
                },
              ],
            },
          ],
        },
      },
    },
    {
      kind: "activated",
      phase: "primary",
      text: "Remove five Toxic Counters. Target Clash card gets -5/-5 and loses all abilities this turn.",
      cost: { kind: "removeCounters", target: { type: "source" }, counter: "toxic", amount: 5 },
      effects: [
        {
          type: "effectGroup",
          effects: [
            { type: "modifyStats", target: chosen, attack: -5, defense: -5, duration: "endOfTurn" },
            { type: "suppressAbilities", target: chosen },
          ],
        },
      ],
    },
  ],
});

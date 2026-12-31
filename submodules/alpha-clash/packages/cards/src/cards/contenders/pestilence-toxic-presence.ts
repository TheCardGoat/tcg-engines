import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/pestilence-toxic-presence.generated.ts";

export const PestilenceToxicPresence = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      action: true,
      phase: "primary",
      text: "Action. Move any number of Toxic Counters from a permanent you control to target Clash card.",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 25 },
      },
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            zones: ["clash", "contender", "accessory", "clashground"],
            controller: "friendly",
            hasCounter: "toxic",
          },
          min: 0,
          max: 1,
          prompt: "Move Toxic Counters from one permanent",
          then: [
            {
              type: "chooseCount",
              prompt: "Move how many Toxic Counters?",
              controller: "friendly",
              max: { type: "counterTotal", target: { type: "selected" }, counter: "toxic" },
              then: [
                {
                  type: "moveCounters",
                  counter: "toxic",
                  source: { type: "selected" },
                  target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
                  amount: { type: "chosenCount" },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Once per turn, when two or more Toxic Counters are put on an opposing Clash, target player discards one.",
      healthThreshold: 25,
      trigger: { event: "toxicCountersPlaced" },
      observer: { controller: "opponent" },
      oncePerTurn: true,
      effects: [
        {
          type: "discard",
          controller: "any",
          target: { type: "player", controller: "any", chosen: true },
          amount: 1,
        },
      ],
    },
    {
      kind: "static",
      healthThreshold: 15,
      text: "Opposing non-Pestilence Clash cards with Toxic Counters lose all abilities.",
      suppressOpposingToxicExcept: "Pestilence",
    },
  ],
});

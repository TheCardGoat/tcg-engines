import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/mean-streak-boosted.generated.ts";

export const MeanStreakBoosted = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      healthThreshold: 25,
      text: "Friendly Clash cards with no Streak Counters gain a Trigger - Attack.",
      grantAbility: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          withoutCounter: "streak",
        },
        ability: {
          kind: "triggered",
          trigger: { event: "attackDeclared" },
          condition: { type: "isAttacker" },
          text: "Attack: put a Streak Counter here.",
          effects: [
            { type: "addCounters", target: { type: "self" }, counter: "streak", amount: 1 },
          ],
        },
      },
    },
    {
      kind: "activated",
      oncePerTurn: true,
      phase: "primary",
      text: "Engage and remove two Streak Counters from your Clash cards to draw one.",
      condition: {
        type: "allOf",
        conditions: [
          {
            type: "contenderHealth",
            controller: "friendly",
            comparison: { operator: "lte", value: 25 },
          },
          {
            type: "counterTotal",
            target: {
              type: "card",
              zones: ["clash"],
              controller: "friendly",
              cardTypes: ["clash"],
            },
            counter: "streak",
            comparison: { operator: "gte", value: 2 },
          },
        ],
      },
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "removeCountersAmong",
          counter: "streak",
          min: 2,
          max: 2,
          target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
          then: [{ type: "draw", amount: 1, controller: "friendly" }],
        },
      ],
    },
    {
      kind: "static",
      healthThreshold: 15,
      text: "Opposing Clash cards get -1/-0.",
      statMod: {
        target: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
        attack: -1,
        defense: 0,
      },
    },
  ],
});

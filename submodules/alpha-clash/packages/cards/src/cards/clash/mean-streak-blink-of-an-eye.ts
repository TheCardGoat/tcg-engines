//
// Mean-Streak, Blink of an Eye (ac-ac1-082) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-blink-of-an-eye.generated.ts";

export const MeanStreakBlinkOfAnEye = defineCard(acPrintedCard, {
  keywords: ["superspeed"],
  alternateCost: {
    text: "You may play this card without paying its resource cost by sending one [T-Bone] and one [Mean-Streak] Clash card from your Clash Zone to Oblivion.",
    payments: [
      {
        amount: 1,
        destination: "oblivion",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          cardTypes: ["clash"],
          nameIncludes: "T-Bone",
        },
      },
      {
        amount: 1,
        destination: "oblivion",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          cardTypes: ["clash"],
          nameIncludes: "Mean-Streak",
        },
      },
    ],
  },
  abilities: [
    {
      kind: "static",
      text: "If this card has one or more Streak Counters, it gets +1/+1.",
      condition: {
        type: "counterCount",
        counter: "streak",
        comparison: { operator: "gte", value: 1 },
      },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
    },
    {
      kind: "static",
      text: "If this card has three or more Streak Counters, it gets Breakthrough.",
      condition: {
        type: "counterCount",
        counter: "streak",
        comparison: { operator: "gte", value: 3 },
      },
      grantKeyword: { target: { type: "self" }, keyword: "breakthrough" },
    },
    {
      kind: "static",
      text: "If this card has five or more Streak Counters, Clash cards you control get +2/+2.",
      condition: {
        type: "counterCount",
        counter: "streak",
        comparison: { operator: "gte", value: 5 },
      },
      statMod: {
        target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
        attack: 2,
        defense: 2,
      },
    },
    {
      kind: "static",
      text: "If this card has ten or more Streak Counters, it gets +5/+5.",
      condition: {
        type: "counterCount",
        counter: "streak",
        comparison: { operator: "gte", value: 10 },
      },
      statMod: { target: { type: "self" }, attack: 5, defense: 5 },
    },
    {
      kind: "triggered",
      text: "When this card defeats another Clash card, you may put one Streak Counter on it.",
      trigger: { event: "victory" },
      optional: true,
      effects: [{ type: "addCounters", target: { type: "self" }, counter: "streak", amount: 1 }],
    },
  ],
});

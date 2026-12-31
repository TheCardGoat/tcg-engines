import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dueling-dragons.generated.ts";

export const DuelingDragons = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  attachRestriction: {
    text: "Attach to Fangyin.",
    host: { type: "card", zones: ["contender"], controller: "friendly", characterName: "Fangyin" },
  },
  abilities: [
    {
      kind: "activated",
      text: "Engage. When Tempered more than once, defeat a Clash with attack no higher than the host's.",
      phase: "primary",
      cost: { kind: "engage", target: { type: "source" } },
      condition: {
        type: "counterCount",
        counter: "temper",
        comparison: { operator: "gte", value: 2 },
      },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "counterCount",
            counter: "temper",
            comparison: { operator: "gte", value: 2 },
          },
          then: [
            {
              type: "defeat",
              target: {
                type: "card",
                zones: ["clash"],
                cardTypes: ["clash"],
                attackAtMostSourceHost: true,
                chosen: true,
              },
            },
          ],
        },
      ],
    },
    {
      kind: "activated",
      text: "Counter - Play. With at least three Temper Counters you may spend one for Safeguard this turn.",
      counter: "play",
      condition: {
        type: "counterCount",
        counter: "temper",
        comparison: { operator: "gte", value: 3 },
      },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "counterCount",
            counter: "temper",
            comparison: { operator: "gte", value: 3 },
          },
          then: [
            {
              type: "optional",
              prompt: "Spend one Temper Counter for Safeguard?",
              cost: {
                kind: "removeCounters",
                target: { type: "source" },
                counter: "temper",
                amount: 1,
              },
              effects: [
                {
                  type: "gainKeyword",
                  target: { type: "source" },
                  keyword: "safeguard",
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "You may put more than one Temper Counter on this Weapon.",
      unlimitedTemperCounters: true,
    },
  ],
});

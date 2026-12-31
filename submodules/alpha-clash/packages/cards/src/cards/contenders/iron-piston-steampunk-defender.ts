import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/iron-piston-steampunk-defender.generated.ts";

export const IronPistonSteampunkDefender = defineCard(acPrintedCard, {
  symbols: ["destroyer"],
  abilities: [
    {
      kind: "triggered",
      text: "When attacking, may recycle the top card of Oblivion for +1 attack this turn.",
      healthThreshold: 25,
      trigger: { event: "attackDeclared" },
      optional: true,
      condition: {
        type: "cardCount",
        target: { type: "card", zones: ["oblivion"], controller: "friendly" },
        comparison: { operator: "gte", value: 1 },
      },
      effects: [
        {
          type: "returnToDeckBottom",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            topOfOblivion: true,
          },
        },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            { type: "modifyStats", target: { type: "source" }, attack: 1, duration: "endOfTurn" },
          ],
        },
      ],
    },
    {
      kind: "activated",
      action: true,
      text: "Action at 12 or below. Banish ten cards from Oblivion to ready this Contender.",
      phase: "primary",
      condition: {
        type: "allOf",
        conditions: [
          {
            type: "contenderHealth",
            controller: "friendly",
            comparison: { operator: "lte", value: 12 },
          },
          {
            type: "cardCount",
            target: { type: "card", zones: ["oblivion"], controller: "friendly" },
            comparison: { operator: "gte", value: 10 },
          },
        ],
      },
      effects: [
        {
          type: "selectCards",
          target: { type: "card", controller: "friendly", zones: ["oblivion"] },
          moveRequirement: "banished",
          min: 10,
          max: 10,
          then: [
            { type: "banish", target: { type: "selected", zones: ["oblivion"] } },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 10 },
              then: [{ type: "ready", target: { type: "source" } }],
            },
          ],
        },
      ],
    },
  ],
});

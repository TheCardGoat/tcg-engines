import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/magnate-indomitable-will.generated.ts";

export const MagnateIndomitableWill = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Targeted by your non-Clash Buff Action, gain one defense this turn.",
      healthThreshold: 25,
      trigger: { event: "targetedByFriendlyAction" },
      effects: [
        { type: "modifyStats", target: { type: "source" }, defense: 1, duration: "endOfTurn" },
      ],
    },
    {
      kind: "static",
      healthThreshold: 25,
      text: "Cannot attack the opposing Contender against three or more Clash cards.",
      condition: {
        type: "cardCount",
        target: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
        comparison: { operator: "gte", value: 3 },
      },
      attackRestriction: { target: { type: "self" }, onlyCardTypes: ["clash"] },
    },
    {
      kind: "triggered",
      text: "Victory draws one card.",
      healthThreshold: 15,
      trigger: { event: "victory" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Choose Breakthrough or Close Combat this turn.",
      healthThreshold: 15,
      trigger: { event: "startOfTurn" },
      effects: [
        {
          type: "chooseOne",
          options: [
            {
              label: "Breakthrough",
              effects: [
                {
                  type: "gainKeyword",
                  keyword: "breakthrough",
                  target: { type: "source" },
                  duration: "endOfTurn",
                },
              ],
            },
            {
              label: "Close Combat",
              effects: [
                {
                  type: "gainKeyword",
                  keyword: "close-combat",
                  target: { type: "source" },
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});

import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/the-beginning-of-the-end.generated.ts";

export const TheBeginningOfTheEnd = defineCard(acPrintedCard, {
  selfCostReduction: {
    pips: {
      red: {
        type: "count",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          tokenOnly: true,
          exactNames: ["War Minion"],
        },
      },
    },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Opponents cannot play Clashgrounds until your next turn starts.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "forbidClashgroundPlays",
          controller: "opponent",
          duration: "startOfGrantedNextTurn",
        },
      ],
    },
    {
      kind: "triggered",
      text: "At the start of each turn, send up to one Clash and one Accessory. Lose two health unless both are sent.",
      trigger: { event: "startOfTurn", eachPlayer: true },
      effects: [
        {
          type: "effectGroup",
          effects: [
            {
              type: "sendToOblivion",
              target: {
                type: "declared",
                index: 0,
                optional: true,
                selector: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
              },
              additionalTargets: [
                {
                  type: "declared",
                  index: 1,
                  optional: true,
                  selector: {
                    type: "card",
                    cardTypes: ["accessory"],
                    zones: ["clash", "accessory"],
                  },
                },
              ],
            },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 2 },
              then: [],
              otherwise: [{ type: "loseHealth", controller: "friendly", amount: 2 }],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Contenders get +1/-1.",
      statMod: {
        target: { type: "card", cardTypes: ["contender"], zones: ["contender"] },
        attack: 1,
        defense: -1,
      },
    },
  ],
});

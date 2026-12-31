import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/streak-shield.generated.ts";

export const StreakShield = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: {
        type: "targetIsLegal",
        target: {
          type: "card",
          cardTypes: ["clash"],
          controller: "friendly",
          zones: ["clash"],
          nameIncludes: "Mean-Streak",
          chosen: true,
        },
      },
      then: [
        {
          type: "selectCards",
          target: {
            type: "card",
            cardTypes: ["clash"],
            controller: "friendly",
            zones: ["clash"],
            hasCounter: "streak",
          },
          min: 1,
          max: 1,
          then: [
            {
              type: "removeCounters",
              target: { type: "selected", zones: ["clash"] },
              counter: "streak",
              amount: 1,
              then: [
                {
                  type: "gainKeyword",
                  target: {
                    type: "card",
                    cardTypes: ["clash"],
                    controller: "friendly",
                    zones: ["clash"],
                    nameIncludes: "Mean-Streak",
                    chosen: true,
                  },
                  keyword: "safeguard",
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

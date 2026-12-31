import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-nimble-scrapper.generated.ts";
export const MeanStreakNimbleScrapper = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: You may move one Streak Counter to another target friendly Clash.",
      trigger: { event: "attackDeclared" },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
            excludeSelf: true,
          },
          effects: [
            {
              type: "moveCounters",
              source: { type: "source" },
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
                excludeSelf: true,
                chosen: true,
              },
              counter: "streak",
              amount: 1,
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever a friendly Mean-Streak Clash is defeated, put a Streak Counter here.",
      trigger: { event: "defeated" },
      observer: { controller: "friendly", cardTypes: ["clash"], nameIncludes: "Mean-Streak" },
      effects: [{ type: "addCounters", target: { type: "source" }, counter: "streak", amount: 1 }],
    },
  ],
});

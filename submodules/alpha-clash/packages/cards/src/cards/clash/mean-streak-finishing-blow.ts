//
// Mean-Streak, Finishing Blow (ac-db1-123) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-finishing-blow.generated.ts";

export const MeanStreakFinishingBlow = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Put one Streak Counter on each Clash card you control, then ready all Clash cards you control with an initial resource cost of three or less.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "addCounters",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
          counter: "streak",
          amount: 1,
        },
        {
          type: "ready",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            costAtMost: 3,
          },
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Attack: Choose one — Draw one card. Target opponent discards one card.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "chooseOne",
          prompt: "Choose one",
          options: [
            {
              label: "Draw one card",
              effects: [{ type: "draw", controller: "friendly", amount: 1 }],
            },
            {
              label: "Target opponent discards one card",
              effects: [{ type: "discard", controller: "opponent", amount: 1 }],
            },
          ],
        },
      ],
    },
  ],
});

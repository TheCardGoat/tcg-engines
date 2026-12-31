//
// Mean-Streak, Intercepting (ac-ac1-080) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-intercepting.generated.ts";

export const MeanStreakIntercepting = defineCard(acPrintedCard, {
  keywords: ["interception"],
  abilities: [
    {
      kind: "triggered",
      text: "Put one Streak Counter on this card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "addCounters",
          target: {
            type: "self",
          },
          counter: "streak",
          amount: 1,
        },
      ],
    },
  ],
});

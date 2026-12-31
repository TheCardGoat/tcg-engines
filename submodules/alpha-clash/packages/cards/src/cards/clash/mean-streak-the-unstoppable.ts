//
// Mean-Streak, the Unstoppable (ac-st2-003) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-the-unstoppable.generated.ts";

export const MeanStreakTheUnstoppable = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Put one Streak Counter on target Clash card you control.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
          effects: [
            {
              type: "addCounters",
              target: { type: "card", controller: "friendly", cardTypes: ["clash"], chosen: true },
              counter: "streak",
              amount: 1,
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "If this card has two or more Streak Counters on it, it gets +1/-1 and Breakthrough.",
      condition: {
        type: "counterCount",
        counter: "streak",
        comparison: { operator: "gte", value: 2 },
      },
      statMod: { target: { type: "self" }, attack: 1, defense: -1 },
      grantKeyword: { target: { type: "self" }, keyword: "breakthrough" },
    },
  ],
});

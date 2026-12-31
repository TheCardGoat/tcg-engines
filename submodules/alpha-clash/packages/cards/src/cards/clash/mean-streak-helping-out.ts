//
// Mean-Streak, Helping Out (ac-ac3-096) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-helping-out.generated.ts";

export const MeanStreakHelpingOut = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Put one Streak Counter on target Clash card you control.",
      trigger: {
        event: "obstructDeclared",
      },
      condition: { type: "isObstructor" },
      effects: [
        {
          type: "addCounters",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
          },
          counter: "streak",
          amount: 1,
        },
      ],
    },
  ],
});

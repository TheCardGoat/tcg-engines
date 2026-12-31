//
// Mean-Streak, Looking for Trouble (ac-ac1-075) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-looking-for-trouble.generated.ts";

export const MeanStreakLookingForTrouble = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Put one Streak Counter on this card.",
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
    {
      kind: "static",
      text: "This card gets +1/+0 for each Streak Counter on it.",
      statMod: {
        target: {
          type: "self",
        },
        attack: {
          perCounter: "streak",
        },
      },
    },
  ],
});

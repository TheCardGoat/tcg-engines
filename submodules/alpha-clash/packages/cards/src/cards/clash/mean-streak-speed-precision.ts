//
// Mean-Streak, Speed & Precision (ac-ac3-098) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-speed-precision.generated.ts";

export const MeanStreakSpeedPrecision = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Put one Streak Counter on this card.",
      trigger: {
        event: "attackDeclared",
      },
      condition: {
        type: "isAttacker",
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
      text: "This card gets +0/+1 for each Streak Counter on it.",
      statMod: {
        target: {
          type: "self",
        },
        defense: {
          perCounter: "streak",
        },
      },
    },
    {
      kind: "triggered",
      text: "Whenever this card deals clash damage to a Contender, you may put one Streak Counter on it.",
      trigger: {
        event: "dealtClashDamageToContender",
      },
      optional: true,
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

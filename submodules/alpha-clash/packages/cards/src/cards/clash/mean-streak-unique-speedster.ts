//
// Mean-Streak, Unique Speedster (ac-ac1-079) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-unique-speedster.generated.ts";

export const MeanStreakUniqueSpeedster = defineCard(acPrintedCard, {
  keywords: ["interception", "superspeed"],
  abilities: [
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

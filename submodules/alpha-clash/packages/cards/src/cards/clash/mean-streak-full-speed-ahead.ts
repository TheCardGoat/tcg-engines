//
// Mean-Streak, Full Speed Ahead (ac-ac7-123) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-full-speed-ahead.generated.ts";

export const MeanStreakFullSpeedAhead = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Put a Streak Counter on this card. You may move one Streak Counter from each other Clash card you control to this card. Then deal damage equal to this card's attack power to another target Clash card.\nThis card gets +1/+0 for each Streak Counter on it.",
    },
  ],
});

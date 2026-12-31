//
// Mean-Streak, Quick Reflexes (ac-st2-004) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-quick-reflexes.generated.ts";

export const MeanStreakQuickReflexes = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If this card has three or more Streak Counters on it, ready this card. If not, put one Streak Counter on this card. This effect triggers only once per turn.",
    },
    {
      kind: "unparsed",
      text: "Put two Streak Counters on target Clash card you control.",
    },
  ],
});

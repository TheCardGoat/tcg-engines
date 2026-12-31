//
// Mean-Streak, Caretaker (ac-ac7-122) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-caretaker.generated.ts";

export const MeanStreakCaretaker = defineCard(acPrintedCard, {
  // "If there are three or more Streak Counters among Clash cards you
  // control, this costs U less" — rule 115.4 self-variant: the discount is
  // definition-level (a card's own static cannot discount its own play
  // cost, which is evaluated while the card is still off the battlefield).
  selfCostReduction: {
    condition: {
      type: "counterTotal",
      counter: "streak",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        zones: ["clash"],
      },
      comparison: { operator: "gte", value: 3 },
    },
    pips: { blue: 1 },
  },
  abilities: [],
});

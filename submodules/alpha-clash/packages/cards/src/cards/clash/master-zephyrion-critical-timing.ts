//
// Master Zephyrion, Critical Timing (ac-vtd2-010-p-white) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/master-zephyrion-critical-timing.generated.ts";

export const MasterZephyrionCriticalTiming = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[SENTINEL]",
    },
    {
      kind: "unparsed",
      text: "Reduce the cost of the next Clashground you play this turn by two resources of any color. The first time you play a Clashground this turn, draw a card.",
    },
  ],
});

//
// Master Zephyrion, Always Ready (ac-ac6-079) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/master-zephyrion-always-ready.generated.ts";

export const MasterZephyrionAlwaysReady = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "When you play a non-Clash Buff Action card for the first time on your turn, you may ready this card.",
    },
  ],
});

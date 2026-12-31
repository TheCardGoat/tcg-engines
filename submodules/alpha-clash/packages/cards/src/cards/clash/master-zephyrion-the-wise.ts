//
// Master Zephyrion, the Wise (ac-ac6-082) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/master-zephyrion-the-wise.generated.ts";

export const MasterZephyrionTheWise = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "When you play a non-Clash Buff Action card for the first time each turn, this card gets +3/+0 until end of turn.",
    },
  ],
});

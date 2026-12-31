//
// Master Zephyrion, Channeling Focus (ac-ac6-080) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/master-zephyrion-channeling-focus.generated.ts";

export const MasterZephyrionChannelingFocus = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "The next non-Clash Buff Action card you play this turn costs W less.",
    },
  ],
});

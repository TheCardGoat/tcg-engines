//
// The Aftermath (ac-ac4-119) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/the-aftermath.generated.ts";

export const TheAftermath = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If this Clashground sent another Clashground to Oblivion, choose three target Clash cards. Then...\n- Deal one damage to target Clash card.\n- Deal two damage to another target Clash card.\n- Deal three damage to another target Clash card.",
    },
  ],
});

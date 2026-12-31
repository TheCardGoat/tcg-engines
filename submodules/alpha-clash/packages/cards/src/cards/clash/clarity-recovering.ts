//
// Clarity, Recovering (ac-ac6-076) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-recovering.generated.ts";

export const ClarityRecovering = defineCard(acPrintedCard, {
  keywordValues: {
    recover: 1,
  },
  abilities: [],
});

//
// Thragor, Savage Momentum (ac-ac7-022) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/thragor-savage-momentum.generated.ts";

export const ThragorSavageMomentum = defineCard(acPrintedCard, {
  symbols: ["sentinel"],
  keywords: ["breakthrough"],
  abilities: [],
});

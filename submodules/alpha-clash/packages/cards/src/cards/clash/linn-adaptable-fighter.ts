//
// LINN, Adaptable Fighter (ac-ac1-057) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/linn-adaptable-fighter.generated.ts";

export const LinnAdaptableFighter = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [],
});

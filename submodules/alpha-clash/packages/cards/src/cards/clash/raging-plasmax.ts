//
// Raging Plasmax (ac-ac2-086) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/raging-plasmax.generated.ts";

export const RagingPlasmax = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [],
});

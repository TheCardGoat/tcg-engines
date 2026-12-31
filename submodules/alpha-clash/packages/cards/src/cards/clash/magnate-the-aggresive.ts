//
// Magnate, the Aggresive (ac-ac4-153) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-the-aggresive.generated.ts";

export const MagnateTheAggresive = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [],
});

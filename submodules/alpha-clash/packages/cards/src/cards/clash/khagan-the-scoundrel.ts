//
// Khagan, the Scoundrel (ac-ac4-150) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/khagan-the-scoundrel.generated.ts";

export const KhaganTheScoundrel = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [],
});

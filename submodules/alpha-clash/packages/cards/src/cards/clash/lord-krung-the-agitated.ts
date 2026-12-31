//
// Lord Krung, the Agitated (ac-ac4-152) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/lord-krung-the-agitated.generated.ts";

export const LordKrungTheAgitated = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [],
});

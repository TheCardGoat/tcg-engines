//
// Menacing Magnate (ac-ac1-031) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/menacing-magnate.generated.ts";

export const MenacingMagnate = defineCard(acPrintedCard, {
  keywords: ["breakthrough", "flight"],
  abilities: [],
});

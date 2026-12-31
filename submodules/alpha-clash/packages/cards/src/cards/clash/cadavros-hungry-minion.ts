//
// Cadavros' Hungry Minion (ac-ac7-050) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cadavros-hungry-minion.generated.ts";

export const CadavrosHungryMinion = defineCard(acPrintedCard, {
  keywords: ["necrotic"],
  abilities: [],
});

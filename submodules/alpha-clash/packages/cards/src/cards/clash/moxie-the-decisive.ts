//
// Moxie, the Decisive (ac-ac4-154) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/moxie-the-decisive.generated.ts";

export const MoxieTheDecisive = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [],
});

//
// Apex, the Fastest (ac-ac4-146) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/apex-the-fastest.generated.ts";

export const ApexTheFastest = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [],
});

//
// Warcry, Heightened Senses (ac-tp1-017) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/warcry-heightened-senses.generated.ts";

export const WarcryHeightenedSenses = defineCard(acPrintedCard, {
  keywords: ["flight", "restore"],
  keywordValues: { restore: 1 },
});

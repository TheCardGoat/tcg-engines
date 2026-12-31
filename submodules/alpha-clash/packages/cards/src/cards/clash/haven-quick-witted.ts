//
// Haven, Quick Witted (ac-ac4-149) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-quick-witted.generated.ts";

export const HavenQuickWitted = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [],
});

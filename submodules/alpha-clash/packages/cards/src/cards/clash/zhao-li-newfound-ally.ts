//
// Zhao Li, Newfound Ally (ac-ac3-073) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/zhao-li-newfound-ally.generated.ts";

export const ZhaoLiNewfoundAlly = defineCard(acPrintedCard, {
  keywords: ["close-combat"],
  abilities: [],
});

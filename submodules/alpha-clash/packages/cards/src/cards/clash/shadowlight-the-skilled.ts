//
// Shadowlight, the Skilled (ac-ac4-155) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-the-skilled.generated.ts";

export const ShadowlightTheSkilled = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [],
});

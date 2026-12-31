//
// Shadowblade, Heightened Awareness (ac-ac7-125) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-heightened-awareness.generated.ts";

export const ShadowbladeHeightenedAwareness = defineCard(acPrintedCard, {
  keywords: ["superspeed"],
  abilities: [],
});

//
// Shadowlight, Chasing Shadows (ac-tp1-004) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-chasing-shadows.generated.ts";

export const ShadowlightChasingShadows = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Trigger – Defeat: You may discard a [Shadowlight] Clash card from your hand. If you do, the next time this card enters Oblivion, put it into play.",
    },
  ],
});

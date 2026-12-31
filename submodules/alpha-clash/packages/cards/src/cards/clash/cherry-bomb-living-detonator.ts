//
// Cherry Bomb, Living Detonator (ac-tp1-026) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cherry-bomb-living-detonator.generated.ts";

export const CherryBombLivingDetonator = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Deal one damage to target Clash card. If that card has a Trigger - Defeat, deal three damage to that Clash card instead.",
    },
  ],
});

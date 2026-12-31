//
// Master Zephyrion, Coiled Strike (ac-ac7-078) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/master-zephyrion-coiled-strike.generated.ts";

export const MasterZephyrionCoiledStrike = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If the Portal was activated this turn, Engage target Clash card you don't control.",
    },
  ],
});

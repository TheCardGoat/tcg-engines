//
// Conquest, the Unrivaled (ac-sotv-050) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-the-unrivaled.generated.ts";

export const ConquestTheUnrivaled = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Close Combat, Undisputed, Unrivaled",
    },
    {
      kind: "unparsed",
      text: "Put an engaged [War Minion] into play under target opposing player's control.",
    },
  ],
});

//
// Conquest, Roaring Challenge (ac-sotv-022) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-roaring-challenge.generated.ts";

export const ConquestRoaringChallenge = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Harbinger], Breakthrough",
    },
    {
      kind: "unparsed",
      text: "Up to one target opposing Clash card must attack next turn if able. If no Clash cards are chosen this way, the first Clash card the opponent plays next turn must attack if able.",
    },
  ],
});

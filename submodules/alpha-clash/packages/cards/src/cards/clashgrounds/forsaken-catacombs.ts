//
// Forsaken Catacombs (ac-ac5-004) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/forsaken-catacombs.generated.ts";

export const ForsakenCatacombs = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Once per turn, whenever a Clash card is sent to a player's Oblivion, that player may put a Clash card with an initial resource cost of two or less from their Oblivion into play engaged.",
    },
  ],
});

//
// Chaotic Grounds (ac-sotv-001) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/chaotic-grounds.generated.ts";

export const ChaoticGrounds = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Reduce the cost to play this card by Fire for each uniquely named [Death] in your Oblivion.",
    },
    {
      kind: "unparsed",
      text: "When a card enters play from Oblivion, your Contender gain one health.",
    },
    {
      kind: "unparsed",
      text: "This card counts as a [Death] Clash card for your effects.",
    },
  ],
});

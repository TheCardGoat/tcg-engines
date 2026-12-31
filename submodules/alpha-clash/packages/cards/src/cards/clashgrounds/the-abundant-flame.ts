//
// The Abundant Flame (ac-ac7-075) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/the-abundant-flame.generated.ts";

export const TheAbundantFlame = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "When a Clash card is defeated by non-clash damage, Engage: Your Contender gains health equal to the defeated card's specific cost.",
    },
    {
      kind: "unparsed",
      text: "You may spend W as if it were R to play Action cards.",
    },
    {
      kind: "unparsed",
      text: "When this would leave play, return a W or R non-Clash Buff Action from your Oblivion to your hand.",
    },
  ],
});

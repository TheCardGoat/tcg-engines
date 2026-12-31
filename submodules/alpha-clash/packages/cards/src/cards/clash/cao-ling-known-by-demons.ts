//
// Cao Ling, Known by Demons (ac-tp1-013) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cao-ling-known-by-demons.generated.ts";

export const CaoLingKnownByDemons = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "When this card deals clash damage to a Contender, treat this card as having an initial resource cost of one greater until the start of your next turn.",
    },
    {
      kind: "unparsed",
      text: "If this card is attacking for the second time this turn, draw a card.\nYou can only play this card if your Contender is a [Rogue symbol].",
    },
  ],
});

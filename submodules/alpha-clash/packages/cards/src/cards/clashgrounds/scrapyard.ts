//
// Scrapyard (ac-tp1-025) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/scrapyard.generated.ts";

export const Scrapyard = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Each player may discard a card. Each player that does returns a non-Trap Accessory with an initial resource cost of two or less without Unrivaled from their Oblivion to play.\nAt the start of your turn, you may discard a card. If you do, return a non-Trap Accessory with an initial resource cost of two or less without Unrivaled from your Oblivion to play.\nWhile you control more Accessories than each opponent, your Contender gets +0/+1.",
    },
  ],
});

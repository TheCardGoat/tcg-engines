//
// Fear Eater (ac-tp1-020) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/fear-eater.generated.ts";

export const FearEater = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Each player diminishes two cards.",
    },
    {
      kind: "unparsed",
      text: "Put up to three cards in target opponent's Oblivion on the bottom of their deck. If there are no cards in that player's Oblivion, this card gets +X/+X until the start of your next turn, where X is equal to the number of cards put on the bottom of their deck that way. If you control no other Clash cards, draw a card.",
    },
  ],
});

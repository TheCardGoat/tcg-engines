//
// Dominion of Minds (ac-ac7-024) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dominion-of-minds.generated.ts";

export const DominionOfMinds = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "When a Clash card is sent to Oblivion, Engage: Banish that card under this card instead.",
    },
    {
      kind: "unparsed",
      text: "You may play a card banished by this, treating its specific cost as black.",
    },
  ],
});

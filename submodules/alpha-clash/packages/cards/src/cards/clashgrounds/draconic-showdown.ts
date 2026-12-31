//
// Draconic Showdown (ac-ac7-142) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/draconic-showdown.generated.ts";

export const DraconicShowdown = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Sentinel, Dragon Symbol]",
    },
    {
      kind: "unparsed",
      text: 'Action: Wrath: Put the bottom card of your deck into play without paying its cost and it gets, "At the end of turn, put this into Oblivion". (Dragon Symbol) cards get Flight until end of turn.',
    },
  ],
});

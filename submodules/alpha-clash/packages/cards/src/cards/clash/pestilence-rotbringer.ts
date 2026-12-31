//
// Pestilence, Rotbringer (ac-sotv-014) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-rotbringer.generated.ts";

export const PestilenceRotbringer = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive",
    },
    {
      kind: "unparsed",
      text: "This card gets +X/+0 where X is the number of Toxic Counters on this.",
    },
    {
      kind: "unparsed",
      text: "You may defeat a Clash card you control. If you do, put X Toxic Counters onto this where X is the specific resource cost of the defeated card.",
    },
    {
      kind: "unparsed",
      text: "Whenever one or more cards are discarded, put a Toxic Counter on this. If you do and this has four or more Toxic Counters, draw a card.",
    },
  ],
});

//
// Clarity's Ring (ac-tp1-033) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/clarity-s-ring.generated.ts";

export const ClaritySRing = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Safeguard, Unrivaled",
    },
    {
      kind: "unparsed",
      text: "At the start of your turn, target Contender gains one health.",
    },
    {
      kind: "unparsed",
      text: "[Rogue symbol] Clash cards you control gain [Alpha Hunter symbol] affiliation.",
    },
    {
      kind: "unparsed",
      text: "[Alpha Hunter symbol] Clash cards you control gain [Rogue symbol] affiliation.",
    },
    {
      kind: "unparsed",
      text: "This card can only be played if your Contender is a [Rogue symbol].",
    },
  ],
});

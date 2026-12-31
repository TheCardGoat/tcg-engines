//
// Vantage Point (ac-sotv-019) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/vantage-point.generated.ts";

export const VantagePoint = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Harbinger]",
    },
    {
      kind: "unparsed",
      text: "Search your deck for a non-Unrivaled Weapon with a resource cost of two or less and put it into play. If it has Exclusive, you may attach it without paying its attach cost.",
    },
    {
      kind: "unparsed",
      text: "At the end of the turn, you may detach a Weapon you control.",
    },
  ],
});

//
// Congress Plaza Hotel Rooftop (ac-ac5-120) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/congress-plaza-hotel-rooftop.generated.ts";

export const CongressPlazaHotelRooftop = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Alpha Hunter symbol] Clash cards get +1/+1. During your Primary Phase, may engage a [Paul] Clash card you control instead of paying the attach cost to attach a Weapon to an [Alpha Hunter symbol] Clash card.",
    },
  ],
});

//
// Subway Car (ac-ac5-005) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/subway-car.generated.ts";

export const SubwayCar = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "You may search your deck for a Weapon without  Unrivaled with an initial resource cost of one or less and add it to your hand.\n[Alpha Hunter symbol] Clash cards with a Weapon attached get +0/+1.",
    },
  ],
});

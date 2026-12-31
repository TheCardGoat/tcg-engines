//
// Intensifying Battlefield (ac-sotv-049) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/intensifying-battlefield.generated.ts";

export const IntensifyingBattlefield = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Unrivaled",
    },
    {
      kind: "unparsed",
      text: "When one or more Counters would get added to a Clash card by an effect you control, add an additional Counter of the same type.",
    },
    {
      kind: "unparsed",
      text: "When this would leave play, you may remove three counters you control from play. If you do, return this to your hand instead.",
    },
  ],
});

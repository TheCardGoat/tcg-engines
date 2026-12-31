//
// Interdimensional Doorway (ac-ac5-093) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/interdimensional-doorway.generated.ts";

export const InterdimensionalDoorway = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "You may activate the Portal. If you control an [Alpha Aster] Contender, the Portal can't be activated by opponents' card effects.",
    },
  ],
});

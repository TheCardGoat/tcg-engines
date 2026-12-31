//
// Visions of the Future (ac-ac4-063) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/visions-of-the-future.generated.ts";

export const VisionsOfTheFuture = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Flip all Traps face up. Then target [Earth] Clash card you control gets +1/+1 for each face up Trap in play until end of turn.",
    },
  ],
});

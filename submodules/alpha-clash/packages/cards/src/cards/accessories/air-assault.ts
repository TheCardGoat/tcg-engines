//
// Air Assault (ac-ac4-136) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/air-assault.generated.ts";

export const AirAssault = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive",
    },
    {
      kind: "unparsed",
      text: "If a Trigger - Enter effect of a card you control would trigger, that effect triggers an additional time.",
    },
  ],
});

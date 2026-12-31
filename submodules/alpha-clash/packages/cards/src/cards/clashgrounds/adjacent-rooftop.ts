//
// Adjacent Rooftop (ac-ac5-034) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/adjacent-rooftop.generated.ts";

export const AdjacentRooftop = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If a source your opponent controls would deal non-clash damage to a Contender or Clash card you control, it deals that much damage minus one instead.",
    },
    {
      kind: "unparsed",
      text: "Reveal X [Avenging Guy] Clash cards from your hand. If you do, deal X non-clash damage to target Clash card where X is the number of [Avenging Guy] Clash cards revealed.",
    },
  ],
});

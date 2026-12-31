//
// Cosmic Journey (ac-ac6-125) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/cosmic-journey.generated.ts";

export const CosmicJourney = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive, Safeguard",
    },
    {
      kind: "unparsed",
      text: "Action: Roll a D6. If you roll a...",
    },
    {
      kind: "unparsed",
      text: "- 1-2: Diminish one card.",
    },
    {
      kind: "unparsed",
      text: "- 3-4: Target opponent diminishes one card.",
    },
    {
      kind: "unparsed",
      text: "- 5-6: You may activate the Portal",
    },
  ],
});

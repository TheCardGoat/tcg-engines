//
// Grand Academia (ac-ac5-063) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/grand-academia.generated.ts";

export const GrandAcademia = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Clash cards lose Torment and can't get Torment.",
    },
    {
      kind: "unparsed",
      text: "Players can only activate up to one Trap each turn.",
    },
  ],
});

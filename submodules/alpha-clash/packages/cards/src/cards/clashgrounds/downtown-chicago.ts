//
// Downtown Chicago (ac-st2-002) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/downtown-chicago.generated.ts";

export const DowntownChicago = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Weapons cost one additional resource of any color to attach.",
    },
  ],
});

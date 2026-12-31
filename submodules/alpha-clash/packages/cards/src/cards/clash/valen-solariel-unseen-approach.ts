//
// Valen Solariel, Unseen Approach (ac-ac7-086) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/valen-solariel-unseen-approach.generated.ts";

export const ValenSolarielUnseenApproach = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "The next Action you play or Action effect you activate this turn costs WW less.",
    },
  ],
});

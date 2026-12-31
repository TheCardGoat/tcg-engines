//
// Thragor, the Resilient (ac-ac6-023) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/thragor-the-resilient.generated.ts";

export const ThragorTheResilient = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If you control more Clash cards than any opponent, this card gets Observant.",
    },
  ],
});

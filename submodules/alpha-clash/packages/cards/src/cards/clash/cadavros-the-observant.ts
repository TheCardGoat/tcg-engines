//
// Cadavros, the Observant (ac-ac6-048) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cadavros-the-observant.generated.ts";

export const CadavrosTheObservant = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive, Observant",
    },
    {
      kind: "unparsed",
      text: "While you control a [Thragor] Clash card, your Contender cannot be attacked.",
    },
    {
      kind: "unparsed",
      text: "[Thragor] Clash cards you control must attack each turn if able.",
    },
  ],
});

//
// Magnate, the Undisputed (ac-ac1-037) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-the-undisputed.generated.ts";

export const MagnateTheUndisputed = defineCard(acPrintedCard, {
  keywordValues: { "awe-factor": 2 },
  keywords: ["undisputed"],
  selfCostReduction: {
    optional: true,
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        nameIncludes: "Magnate",
        zones: ["clash"],
      },
      comparison: { operator: "gte", value: 2 },
    },
    pips: { green: 1 },
  },
  abilities: [],
});

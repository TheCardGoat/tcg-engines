//
// Rizlac, the Depraved (ac-ks-ac1-023) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/rizlac-the-depraved.generated.ts";

export const RizlacTheDepraved = defineCard(acPrintedCard, {
  keywords: ["necrotic"],
  selfCostReduction: {
    optional: true,
    condition: {
      type: "defeatedCount",
      affiliations: ["alpha", "discarded"],
      comparison: {
        operator: "gte",
        value: 3,
      },
    },
    pips: { black: 3 },
  },
});

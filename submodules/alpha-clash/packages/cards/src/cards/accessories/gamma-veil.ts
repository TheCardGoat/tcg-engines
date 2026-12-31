//
// Gamma Veil (ac-ac3-048) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/gamma-veil.generated.ts";

export const GammaVeil = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Attached Contender can't be dealt non-clash damage.",
      preventDamage: {
        target: {
          type: "self",
        },
        damageType: "non-clash",
      },
    },
  ],
});

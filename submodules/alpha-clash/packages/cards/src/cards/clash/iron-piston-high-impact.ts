//
// Iron Piston, High Impact (ac-ac6-015) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/iron-piston-high-impact.generated.ts";

export const IronPistonHighImpact = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Magnitude 10: This card gets +1/+1.",
      condition: {
        type: "magnitudeAtLeast",
        value: 10,
      },
      statMod: {
        target: {
          type: "self",
        },
        attack: 1,
        defense: 1,
      },
    },
  ],
});

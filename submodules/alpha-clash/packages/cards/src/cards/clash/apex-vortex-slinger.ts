//
// Apex, Vortex Slinger (ac-ac1-084) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/apex-vortex-slinger.generated.ts";

export const ApexVortexSlinger = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [
    {
      kind: "activated",
      text: "Negate that attack.",
      counter: "attack",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      effects: [
        {
          type: "negateAttack",
        },
      ],
    },
  ],
});

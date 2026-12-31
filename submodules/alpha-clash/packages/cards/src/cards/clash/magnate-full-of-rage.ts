//
// Magnate, Full of Rage (ac-ac3-038) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-full-of-rage.generated.ts";

export const MagnateFullOfRage = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "[Magnate] Clash cards cost G less to play.",
      playCostReduction: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          nameIncludes: "Magnate",
        },
        amount: 1,
        color: "green",
      },
    },
  ],
});

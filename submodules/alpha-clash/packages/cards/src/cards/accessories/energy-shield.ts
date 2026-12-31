//
// Energy Shield (ac-ac1-113) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/energy-shield.generated.ts";

export const EnergyShield = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Attached Clash card gets +0/+1 and Enrage 1.",
      statMod: {
        target: {
          type: "self",
        },
        attack: 0,
        defense: 1,
      },
    },
  ],
});

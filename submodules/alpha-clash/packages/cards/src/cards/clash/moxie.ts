//
// Moxie (ac-ac1-009) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/moxie.generated.ts";

export const Moxie = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "This card gets +1/+2 as long as one or more Weapons are attached to it.",
      condition: {
        type: "hasAttachedWeapon",
      },
      statMod: {
        target: {
          type: "self",
        },
        attack: 1,
        defense: 2,
      },
    },
  ],
});

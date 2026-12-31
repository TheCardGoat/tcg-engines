//
// Sinai, Investigating (ac-ac6-155) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sinai-investigating.generated.ts";

export const SinaiInvestigating = defineCard(acPrintedCard, {
  keywords: ["interception"],
  abilities: [
    {
      kind: "static",
      text: "While this card has a Weapon attached, it gets +1/+0.",
      condition: {
        type: "hasAttachedWeapon",
      },
      statMod: {
        target: {
          type: "self",
        },
        attack: 1,
      },
    },
  ],
});

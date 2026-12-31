//
// Sinai, Cyberweaver (ac-ac6-154) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sinai-cyberweaver.generated.ts";

export const SinaiCyberweaver = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "While this card has an attached [Nanoshield], it gets +2/+0.",
      condition: { type: "hasAttachedWeapon", nameIncludes: "Nanoshield" },
      statMod: {
        target: { type: "self" },
        attack: 2,
        defense: 0,
      },
    },
  ],
});

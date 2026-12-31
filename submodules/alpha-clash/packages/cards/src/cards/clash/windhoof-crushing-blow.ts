//
// Windhoof, Crushing Blow (ac-ac7-090) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof-crushing-blow.generated.ts";

export const WindhoofCrushingBlow = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "While this has a Weapon attached, it gets Close Combat.",
      condition: { type: "hasAttachedWeapon" },
      grantKeyword: {
        target: { type: "self" },
        keyword: "close-combat",
      },
    },
  ],
});

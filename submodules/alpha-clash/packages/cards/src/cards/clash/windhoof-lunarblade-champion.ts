//
// Windhoof, Lunarblade Champion (ac-ac6-085) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof-lunarblade-champion.generated.ts";

export const WindhoofLunarbladeChampion = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If this card has a Weapon attached, it gets Superspeed until the end of the clash.",
      trigger: {
        event: "obstructDeclared",
      },
      condition: {
        type: "allOf",
        conditions: [{ type: "isObstructor" }, { type: "hasAttachedWeapon" }],
      },
      effects: [
        {
          type: "gainKeyword",
          target: {
            type: "self",
          },
          keyword: "superspeed",
          duration: "endOfClash",
        },
      ],
    },
  ],
});

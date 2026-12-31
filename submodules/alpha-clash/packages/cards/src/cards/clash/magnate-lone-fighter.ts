//
// Magnate, Lone Fighter (ac-ac3-040) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-lone-fighter.generated.ts";

export const MagnateLoneFighter = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [
    {
      kind: "static",
      text: "This card gets +4/+4 as long as you control no other Clash cards.",
      condition: {
        type: "clashCardCount",
        controller: "friendly",
        comparison: {
          operator: "lte",
          value: 1,
        },
      },
      statMod: {
        target: {
          type: "self",
        },
        attack: 4,
        defense: 4,
      },
    },
  ],
});

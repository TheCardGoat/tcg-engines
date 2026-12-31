//
// Blazing Khagan (ac-ac3-035) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/blazing-khagan.generated.ts";

export const BlazingKhagan = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "If your Contender has a Weapon attached to it, this card gets Flight.",
      condition: { type: "contenderHasAttachedWeapon", controller: "friendly" },
      grantKeyword: { target: { type: "self" }, keyword: "flight" },
    },
  ],
});

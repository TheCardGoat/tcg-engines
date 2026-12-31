import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sinai-interceding.generated.ts";

export const SinaiInterceding = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "With a Weapon this gains Interception.",
      condition: { type: "hasAttachedWeapon" },
      grantKeyword: { target: { type: "self" }, keyword: "interception" },
    },
  ],
});

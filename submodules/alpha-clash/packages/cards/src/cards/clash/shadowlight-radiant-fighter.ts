import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-radiant-fighter.generated.ts";
export const ShadowlightRadiantFighter = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Cannot be obstructed by Clash cards whose current attack is lower than this card's initial attack.",
      obstructionGuard: { target: { type: "self" }, obstructorAttackBelowInitialAttack: true },
    },
  ],
});

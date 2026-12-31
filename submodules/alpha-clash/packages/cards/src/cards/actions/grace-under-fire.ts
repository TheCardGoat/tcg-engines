import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/grace-under-fire.generated.ts";
const attacker = {
  type: "declared",
  index: 0,
  selector: { type: "card", cardTypes: ["clash"], zones: ["clash"], attacking: true },
} as const;
export const GraceUnderFire = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target: attacker },
      then: [
        { type: "loseHealth", controller: "friendly", amount: 2 },
        { type: "dealDamage", target: attacker, amount: 3, damageType: "non-clash" },
      ],
    },
  ],
});

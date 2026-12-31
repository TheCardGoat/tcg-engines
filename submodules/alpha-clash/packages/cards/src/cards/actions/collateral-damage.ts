import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/collateral-damage.generated.ts";
const attacker = {
  type: "declared",
  index: 0,
  selector: { type: "card", cardTypes: ["clash"], zones: ["clash"], attacking: true },
} as const;
const other = {
  type: "declared",
  index: 1,
  optional: true,
  selector: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
} as const;
export const CollateralDamage = defineCard(acPrintedCard, {
  targetDeclaration: {
    target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
    min: 1,
    max: 2,
  },
  effects: [
    { type: "dealDamage", amount: 3, damageType: "non-clash", target: attacker },
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        {
          type: "conditional",
          condition: { type: "targetIsLegal", target: other },
          then: [
            {
              type: "optional",
              prompt: "Pay RR to deal two damage to the other target?",
              cost: { kind: "resources", cost: { total: 2, pips: { red: 2 } } },
              effects: [{ type: "dealDamage", amount: 2, damageType: "non-clash", target: other }],
            },
          ],
        },
      ],
    },
  ],
});

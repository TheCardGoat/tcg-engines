import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/stopping-power.generated.ts";
const shield = {
  type: "preventNextGlobalDamage",
  damageType: "any",
  duration: "endOfClash",
  putOnBottomIfNoDamage: true,
  target: { type: "card", zones: ["clash"], cardTypes: ["clash"], attacking: true, chosen: true },
} as const;
export const StoppingPower = defineCard(acPrintedCard, {
  selfCostReduction: {
    pips: { red: 1 },
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        zones: ["clashground"],
        controller: "friendly",
        cardTypes: ["clashground"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [{ ...shield, amount: 4 }],
      otherwise: [{ ...shield, amount: 2 }],
    },
  ],
});

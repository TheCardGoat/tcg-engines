import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/energy-blast.generated.ts";

export const EnergyBlast = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayCardType", cardType: "clash", costAtMost: 3 },
  effects: [
    {
      type: "onIncomingClashEnter",
      effects: [
        {
          type: "dealDamage",
          target: { type: "eventCard", zones: ["clash"] },
          damageType: "non-clash",
          amount: 2,
        },
      ],
    },
  ],
});

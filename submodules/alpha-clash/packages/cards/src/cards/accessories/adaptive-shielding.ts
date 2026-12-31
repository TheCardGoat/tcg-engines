import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/adaptive-shielding.generated.ts";

export const AdaptiveShielding = defineCard(acPrintedCard, {
  effects: [
    {
      type: "diminish",
      amount: 2,
      controller: "friendly",
      thenChoose: [
        { type: "bindTarget", binding: "charge", target: { type: "selected" } },
        {
          type: "preventNextGlobalDamage",
          damageType: "any",
          duration: "endOfClash",
          amount: { type: "boundProperty", binding: "charge", property: "resourceCostTotal" },
        },
      ],
    },
  ],
});

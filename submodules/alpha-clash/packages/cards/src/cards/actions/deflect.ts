import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/deflect.generated.ts";

export const Deflect = defineCard(acPrintedCard, {
  effects: [
    { type: "preventClashDamage" },
    {
      type: "dealDamage",
      target: { type: "contender", controller: "any", chosen: true },
      amount: 2,
      damageType: "non-clash",
    },
  ],
});

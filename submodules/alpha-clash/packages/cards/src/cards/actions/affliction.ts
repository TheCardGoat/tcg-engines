import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/affliction.generated.ts";

export const Affliction = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: { type: "contenderOrClash", controller: "friendly", chosen: true },
      attack: 1,
      defense: 1,
      duration: "endOfTurn",
    },
    {
      type: "dealDamage",
      target: { type: "contender", controller: "friendly" },
      amount: 1,
      damageType: "non-clash",
    },
  ],
});

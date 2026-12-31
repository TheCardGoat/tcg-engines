import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/burning-fortitude.generated.ts";
export const BurningFortitude = defineCard(acPrintedCard, {
  effects: [
    {
      type: "preventNextDamage",
      target: { type: "contender", controller: "any", chosen: true },
      amount: 1,
      damageType: "any",
      duration: "endOfTurn",
    },
    {
      type: "modifyStats",
      target: { type: "contender", controller: "any", chosen: true },
      attack: 0,
      defense: 1,
      duration: "endOfTurn",
    },
  ],
});

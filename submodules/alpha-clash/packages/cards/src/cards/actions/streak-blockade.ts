import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/streak-blockade.generated.ts";
export const StreakBlockade = defineCard(acPrintedCard, {
  effects: [{ type: "limitFurtherAttacks", controller: "opponent", amount: 1 }],
});

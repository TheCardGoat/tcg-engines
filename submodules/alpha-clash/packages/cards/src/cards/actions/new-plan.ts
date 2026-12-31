import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/new-plan.generated.ts";
const own = {
  type: "card",
  controller: "friendly",
  cardTypes: ["clash", "accessory", "clashground", "action"],
} as const;
export const NewPlan = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayTargets", target: own },
  effects: [{ type: "shuffleIntoOwnerDecks", target: { type: "answeredTargets", selector: own } }],
});

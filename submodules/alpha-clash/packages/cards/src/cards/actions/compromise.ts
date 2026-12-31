import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/compromise.generated.ts";

const look = {
  type: "lookTopPick",
  amount: { type: "playCostTotal" },
  target: { type: "card", zones: ["deck"], controller: "friendly" },
  optionalPick: true,
  remainderDestination: "oblivion",
  destination: "topOfDeck",
} as const;

export const Compromise = defineCard(acPrintedCard, {
  effects: [
    { type: "playerChoice", controller: "friendly", effects: [look] },
    { type: "playerChoice", controller: "opponent", effects: [look] },
  ],
});

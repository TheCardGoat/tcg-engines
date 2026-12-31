import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/mark-of-the-hunted.generated.ts";
export const MarkOfTheHunted = defineCard(acPrintedCard, {
  effects: [
    {
      type: "addCounters",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "opponent",
        chosen: true,
      },
      counter: "bounty",
      amount: 1,
    },
  ],
});

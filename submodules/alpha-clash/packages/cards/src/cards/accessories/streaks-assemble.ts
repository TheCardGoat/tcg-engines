import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/streaks-assemble.generated.ts";
export const StreaksAssemble = defineCard(acPrintedCard, {
  effects: [
    {
      type: "addCounters",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
      counter: "streak",
      amount: 2,
      removeAfterClash: true,
    },
  ],
});

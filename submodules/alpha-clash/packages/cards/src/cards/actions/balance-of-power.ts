import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/balance-of-power.generated.ts";

export const BalanceOfPower = defineCard(acPrintedCard, {
  effects: [
    {
      type: "detach",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
      },
      attachedWeapons: true,
    },
  ],
});

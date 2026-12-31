import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/streak-absorbing-blow.generated.ts";

export const StreakAbsorbingBlow = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
      },
      attack: -2,
      defense: -1,
      duration: "endOfTurn",
    },
  ],
});

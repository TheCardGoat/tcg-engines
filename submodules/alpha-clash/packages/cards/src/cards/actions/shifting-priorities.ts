import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/shifting-priorities.generated.ts";
export const ShiftingPriorities = defineCard(acPrintedCard, {
  effects: [
    {
      type: "removeCounters",
      target: {
        type: "card",
        cardTypes: ["clash", "accessory"],
        excludeSubtypes: ["weapon", "contender-weapon", "trap"],
        zones: ["clash", "accessory"],
        controller: "friendly",
        chosen: true,
      },
      amount: 2,
      then: [
        {
          type: "modifyStats",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});

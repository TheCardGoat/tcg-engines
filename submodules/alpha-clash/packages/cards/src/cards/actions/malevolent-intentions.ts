import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/malevolent-intentions.generated.ts";

export const MalevolentIntentions = defineCard(acPrintedCard, {
  manifestCost: {
    kind: "removeCounters",
    amount: 2,
    counter: "collection",
    target: {
      type: "card",
      controller: "friendly",
      zones: ["clash", "clashground", "accessory", "contender"],
    },
  },
  effects: [
    {
      type: "bindTarget",
      binding: "boost",
      target: {
        type: "card",
        zones: ["clash", "contender"],
        cardTypes: ["clash", "contender"],
        chosen: true,
      },
    },
    {
      type: "modifyStats",
      target: { type: "bound", binding: "boost" },
      attack: 1,
      defense: 1,
      duration: "endOfTurn",
    },
    {
      type: "selectCards",
      prompt: "Engage up to two Relics",
      min: 0,
      max: 2,
      target: {
        type: "card",
        zones: ["accessory"],
        controller: "friendly",
        status: "ready",
        cardTypes: ["accessory"],
        subtypes: ["relic"],
      },
      then: [
        { type: "engage", target: { type: "selected" } },
        {
          type: "modifyStats",
          target: { type: "bound", binding: "boost" },
          attack: { type: "count", target: { type: "selected" } },
          duration: "endOfClash",
        },
        {
          type: "conditional",
          condition: {
            type: "compareAmounts",
            left: { type: "selectedCount" },
            operator: "eq",
            right: 2,
          },
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});

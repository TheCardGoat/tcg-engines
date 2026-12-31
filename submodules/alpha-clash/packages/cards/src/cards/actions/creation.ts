import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/creation.generated.ts";

export const Creation = defineCard(acPrintedCard, {
  distinctColorPayment: true,
  playCondition: {
    text: "Creation requires an Alpha Aster Contender.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        zones: ["contender"],
        controller: "friendly",
        cardTypes: ["contender"],
        characterName: "Alpha Aster",
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "bindTarget",
      binding: "boost",
      target: {
        type: "card",
        zones: ["clash"],
        controller: "friendly",
        cardTypes: ["clash"],
        chosen: true,
      },
    },
    {
      type: "modifyStats",
      target: { type: "bound", binding: "boost" },
      attack: { type: "declaredX" },
      defense: { type: "declaredX" },
      duration: "endOfTurn",
    },
    {
      type: "grantAbility",
      target: { type: "bound", binding: "boost" },
      usePaidResourcesAsX: true,
      duration: "endOfTurn",
      ability: {
        kind: "triggered",
        text: "On Victory return a Clash costing at most the number of resources paid for Creation.",
        trigger: { event: "victory" },
        effects: [
          {
            type: "selectCards",
            min: 1,
            max: 1,
            target: {
              type: "card",
              zones: ["oblivion"],
              controller: "friendly",
              cardTypes: ["clash"],
              costComparedToX: "lte",
            },
            then: [{ type: "returnToHand", target: { type: "selected", zones: ["oblivion"] } }],
          },
        ],
      },
    },
    {
      type: "conditional",
      condition: { type: "compareAmounts", left: "x", operator: "gt", right: 1 },
      then: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});

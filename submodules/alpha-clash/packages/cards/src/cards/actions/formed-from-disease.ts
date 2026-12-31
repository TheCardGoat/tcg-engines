import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/formed-from-disease.generated.ts";

export const FormedFromDisease = defineCard(acPrintedCard, {
  effects: [
    {
      type: "removeCountersAmong",
      min: 0,
      max: 0,
      declaredX: true,
      counter: "toxic",
      target: {
        type: "card",
        zones: ["contender", "clash", "clashground", "accessory"],
        controller: "friendly",
      },
    },
    {
      type: "tutor",
      target: {
        type: "card",
        zones: ["oblivion"],
        controller: "friendly",
        cardTypes: ["clash"],
        characterName: "Pestilence",
        chosen: true,
        costComparedToX: "lte",
      },
      destination: "clash",
      controller: "friendly",
    },
    {
      type: "conditional",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["contender"],
          controller: "friendly",
          cardTypes: ["contender"],
          affiliations: ["harbinger"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      then: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      type: "conditional",
      condition: {
        type: "allOf",
        conditions: [
          { type: "portal", open: true },
          { type: "declaredXAtLeast", value: 3 },
        ],
      },
      then: [
        {
          type: "selectCards",
          target: {
            type: "card",
            zones: ["oblivion"],
            controller: "friendly",
            cardTypes: ["clash"],
            characterName: "Pestilence",
            costAtLeast: 1,
            costAtMost: 1,
          },
          min: 0,
          max: 1,
          prompt: "Take a one-cost Pestilence?",
          then: [{ type: "returnToHand", target: { type: "selected", zones: ["oblivion"] } }],
        },
      ],
    },
  ],
});

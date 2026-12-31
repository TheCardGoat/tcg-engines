import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/shocking-revelation.generated.ts";

export const ShockingRevelation = defineCard(acPrintedCard, {
  selfCostReduction: {
    pips: {
      blue: {
        type: "count",
        target: { type: "card", controller: "opponent", zones: ["hand"] },
        minus: 5,
      },
    },
  },
  effects: [
    { type: "lookAtHand", target: { type: "player", controller: "opponent", chosen: true } },
    {
      type: "selectCards",
      target: {
        type: "playerCards",
        player: { type: "player", controller: "opponent", chosen: true },
        selector: { type: "card", zones: ["hand"] },
      },
      min: 0,
      max: 1,
      moveRequirement: "deck",
      then: [
        {
          type: "tutor",
          controller: "opponent",
          target: { type: "selected", zones: ["hand"] },
          destination: "bottomOfDeck",
        },
      ],
    },
    {
      type: "playerChoice",
      controller: "opponent",
      effects: [
        {
          type: "selectCards",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
          min: {
            type: "countDifference",
            left: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
            right: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
          },
          max: {
            type: "countDifference",
            left: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
            right: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
          },
          moveRequirement: "oblivion",
          then: [{ type: "sendToOblivion", target: { type: "selected", zones: ["clash"] } }],
        },
      ],
    },
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        {
          type: "chooseOne",
          prompt: "Draw a card, put a card into resources engaged, or decline?",
          options: [
            {
              label: "Draw one card",
              effects: [{ type: "draw", controller: "friendly", amount: 1 }],
            },
            {
              label: "Put a card into resources engaged",
              moveRequirement: {
                target: { type: "card", controller: "friendly", zones: ["hand"] },
                destination: "resource",
              },
              effects: [
                {
                  type: "selectCards",
                  target: { type: "card", controller: "friendly", zones: ["hand"] },
                  min: 1,
                  max: 1,
                  moveRequirement: "resource",
                  then: [
                    {
                      type: "tutor",
                      controller: "friendly",
                      target: { type: "selected", zones: ["hand"] },
                      destination: "resource",
                      enterEngaged: true,
                    },
                  ],
                },
              ],
            },
            { label: "Decline", effects: [] },
          ],
        },
      ],
    },
  ],
});

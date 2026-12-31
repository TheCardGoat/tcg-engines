import type { AcActionRules } from "@tcg/alpha-clash-types";
const friendly = {
  type: "declared",
  index: 0,
  selector: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
} as const;
const opposing = {
  type: "declared",
  index: 1,
  selector: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "opponent" },
} as const;
export const iAmDemise: AcActionRules = {
  selfCostReduction: {
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        zones: ["contender"],
        controller: "friendly",
        characterNames: ["Death"],
      },
      comparison: { operator: "gte", value: 1 },
    },
    pips: { black: 1 },
  },
  effects: [
    { type: "sendToOblivion", target: friendly },
    {
      type: "conditional",
      condition: { type: "movedCountAtLeast", value: 1 },
      then: [{ type: "sendToOblivion", target: opposing }],
    },
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            cardTypes: ["clash"],
            excludeKeywords: ["unrivaled"],
          },
          min: 0,
          max: 1,
          moveRequirement: "clash",
          then: [
            { type: "bindTarget", binding: "recovered", target: { type: "selected" } },
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "selected", zones: ["oblivion"] },
              destination: "clash",
              enterEngaged: true,
            },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "loseHealth",
                  controller: "friendly",
                  amount: {
                    type: "boundProperty",
                    binding: "recovered",
                    property: "resourceCostTotal",
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/cadavros-prophet-of-despair.generated.ts";

const discardable = {
  type: "card",
  zones: ["hand"],
  controller: "friendly",
  cardTypes: ["clash"],
  specificCostAtMostResourceCount: true,
} as const;

export const CadavrosProphetOfDespair = defineCard(acPrintedCard, {
  symbols: ["savior"],
  abilities: [
    {
      kind: "activated",
      action: true,
      phase: "primary",
      text: "Action. Discard a Clash within your resources, then put a Discarded Clash with a cost equal to the printed pips into play engaged.",
      condition: {
        type: "allOf",
        conditions: [
          {
            type: "contenderHealth",
            controller: "friendly",
            comparison: { operator: "lte", value: 20 },
          },
          { type: "cardCount", target: discardable, comparison: { operator: "gte", value: 1 } },
        ],
      },
      effects: [
        {
          type: "selectCards",
          target: discardable,
          min: 1,
          max: 1,
          prompt: "Discard a Clash card within your resource count",
          then: [
            { type: "bindTarget", binding: "paid", target: { type: "selected" } },
            { type: "discardSelected" },
            {
              type: "conditional",
              condition: { type: "discardedCountAtLeast", value: 1 },
              then: [
                {
                  type: "withX",
                  amount: {
                    type: "boundProperty",
                    binding: "paid",
                    property: "specificResourceCost",
                  },
                  effects: [
                    {
                      type: "selectCards",
                      target: {
                        type: "card",
                        zones: ["oblivion"],
                        controller: "friendly",
                        cardTypes: ["clash"],
                        affiliations: ["discarded"],
                        costComparedToX: "eq",
                      },
                      targeted: true,
                      min: 1,
                      max: 1,
                      moveRequirement: "clash",
                      prompt: "Return a Discarded Clash of the matching cost",
                      then: [
                        {
                          type: "tutor",
                          target: { type: "selected", zones: ["oblivion"] },
                          controller: "friendly",
                          destination: "clash",
                          amount: 1,
                          enterEngaged: true,
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      healthThreshold: 10,
      text: "Your Clash cards heal your Contender on Defeat if an opposing Clash was also defeated this clash.",
      grantAbility: {
        target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
        ability: {
          kind: "triggered",
          text: "Defeat. If an opposing Clash was defeated this clash, gain one health.",
          trigger: { event: "defeated" },
          effects: [
            {
              type: "conditional",
              condition: { type: "opposingDefeatThisClash" },
              then: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
            },
          ],
        },
      },
    },
  ],
});

import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-growing-contagion.generated.ts";
export const PestilenceGrowingContagion = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Put target Clashground with a resource cost of three or less from your Oblivion into play. Clash cards get -X/-X until end of turn where X is the cost of that Clashground.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "bindTarget",
          binding: "ground",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clashground"],
            zones: ["oblivion"],
            costAtMost: 3,
            chosen: true,
          },
        },
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clashground"],
            zones: ["oblivion"],
            costAtMost: 3,
            chosen: true,
          },
          destination: "clashground",
        },
        {
          type: "modifyStats",
          target: { type: "card", controller: "any", cardTypes: ["clash"], zones: ["clash"] },
          attack: {
            type: "boundProperty",
            binding: "ground",
            property: "resourceCostTotal",
            times: -1,
          },
          defense: {
            type: "boundProperty",
            binding: "ground",
            property: "resourceCostTotal",
            times: -1,
          },
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "static",
      text: "If your Contender is [Pestilence], your [Harbinger] cards get Fortitude.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["contender"],
          zones: ["contender"],
          nameIncludes: "Pestilence",
        },
        comparison: { operator: "gte", value: 1 },
      },
      grantKeyword: {
        target: {
          type: "card",
          controller: "friendly",
          affiliations: ["harbinger"],
          zones: ["clash", "contender", "accessory", "clashground"],
        },
        keyword: "fortitude",
      },
    },
  ],
});

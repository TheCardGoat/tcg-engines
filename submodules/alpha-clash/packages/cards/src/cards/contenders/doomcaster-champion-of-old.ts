import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/doomcaster-champion-of-old.generated.ts";

export const DoomcasterChampionOfOld = defineCard(acPrintedCard, {
  symbols: ["sentinel"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Portal: Distract target opposing Clash card.",
      healthThreshold: 30,
      trigger: { event: "portalActivated" },
      effects: [
        {
          type: "distract",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "activated",
      action: true,
      text: "Action: Conquer: Activate the Portal.",
      condition: {
        type: "allOf",
        conditions: [
          {
            type: "cardCount",
            target: {
              type: "card",
              zones: ["clashground"],
              controller: "friendly",
              cardTypes: ["clashground"],
            },
            comparison: { operator: "gte", value: 1 },
          },
          {
            type: "contenderHealth",
            controller: "friendly",
            comparison: { operator: "lte", value: 30 },
          },
        ],
      },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "cardCount",
            target: {
              type: "card",
              zones: ["clashground"],
              controller: "friendly",
              cardTypes: ["clashground"],
            },
            comparison: { operator: "gte", value: 1 },
          },
          then: [{ type: "activatePortal" }],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Put opposing Clash cards defeated after distraction this turn on the bottom of their owner's deck.",
      healthThreshold: 30,
      trigger: { event: "defeated" },
      observer: { controller: "opponent", cardTypes: ["clash"] },
      condition: { type: "eventCardDistractedThisTurn" },
      effects: [{ type: "returnToDeckBottom", target: { type: "eventCard", zones: ["clash"] } }],
    },
    {
      kind: "triggered",
      text: "You may draw for the first opposing Clash put on the bottom of its owner's deck from play each turn.",
      healthThreshold: 20,
      trigger: { event: "clashPutOnBottomFromPlay", firstOpponentThisTurn: true },
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Conquer: Give the first attacker Breakthrough and Undisputed this clash.",
      healthThreshold: 20,
      trigger: { event: "attackDeclared" },
      observer: { controller: "friendly" },
      condition: {
        type: "allOf",
        conditions: [
          {
            type: "cardCount",
            target: {
              type: "card",
              zones: ["clashground"],
              controller: "friendly",
              cardTypes: ["clashground"],
            },
            comparison: { operator: "gte", value: 1 },
          },
          {
            type: "attacksDeclaredThisTurn",
            controller: "friendly",
            comparison: { operator: "eq", value: 1 },
          },
        ],
      },
      recheckConditionOnResolution: true,
      effects: [
        {
          type: "gainKeyword",
          target: {
            type: "card",
            zones: ["clash", "contender"],
            controller: "friendly",
            attacking: true,
          },
          keyword: "breakthrough",
          duration: "endOfClash",
        },
        {
          type: "gainKeyword",
          target: {
            type: "card",
            zones: ["clash", "contender"],
            controller: "friendly",
            attacking: true,
          },
          keyword: "undisputed",
          duration: "endOfClash",
        },
      ],
    },
  ],
});

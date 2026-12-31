import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/angelic-sword.generated.ts";

export const AngelicSword = defineCard(acPrintedCard, {
  keywords: ["unrivaled", "shroud"],
  deckRestrictions: [{ affiliations: ["harbinger"] }],
  conditionalAttachCost: {
    reduction: {
      color: "each",
      target: { type: "card", zones: ["clashground"], controller: "friendly", limit: 1 },
    },
  },
  abilities: [
    {
      kind: "static",
      text: "Shroud equals your Clashground's specific resource cost.",
      keywordCountValue: {
        keyword: "shroud",
        target: {
          type: "card",
          zones: ["clashground"],
          controller: "friendly",
          cardTypes: ["clashground"],
        },
        countPips: true,
      },
    },
    {
      kind: "static",
      text: "The attached card gets +2/+0.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 2 },
    },
    {
      kind: "static",
      text: "The first Clashground you play each turn costs R or W less.",
      playCostReduction: {
        target: { type: "card", controller: "friendly", cardTypes: ["clashground"] },
        firstOfType: true,
        amount: 1,
        colors: ["red", "white"],
      },
    },
    {
      kind: "triggered",
      trigger: { event: "diminished", firstCategoryThisTurn: "nonClash" },
      oncePerTurn: true,
      observer: { controller: "opponent", cardTypes: ["action", "accessory", "clashground"] },
      text: "Draw when an opponent first diminishes a non-Clash card this turn.",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "static",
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
      text: "Your non-token Harbingers gain Siege 1.",
      grantKeyword: {
        keyword: "siege",
        value: 1,
        target: {
          type: "card",
          zones: ["clash", "contender"],
          controller: "friendly",
          affiliations: ["harbinger"],
          nonToken: true,
        },
      },
    },
  ],
});

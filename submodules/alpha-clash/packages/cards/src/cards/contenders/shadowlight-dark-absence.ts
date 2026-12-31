import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/shadowlight-dark-absence.generated.ts";
export const ShadowlightDarkAbsence = defineCard(acPrintedCard, {
  otherFaceId: "ac-ac4-060",
  startingFaceId: "ac-ac4-060",
  abilities: [
    {
      kind: "triggered",
      text: "At the start of your turn, this Contender loses one health.",
      trigger: { event: "startOfTurn" },
      effects: [{ type: "loseHealth", controller: "friendly", amount: 1 }],
    },
    {
      kind: "activated",
      text: "25: During your Primary Phase, pay W to flip.",
      phase: "primary",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 25 },
      },
      cost: { kind: "resources", cost: { total: 1, pips: { white: 1 } } },
      effects: [{ type: "flipContender", controller: "friendly" }],
    },
    {
      kind: "triggered",
      text: "25: When you flip to this side, if a Clash returned from your Clash Zone to your hand this turn, draw one.",
      healthThreshold: 25,
      trigger: { event: "contenderFlipped" },
      condition: {
        type: "clashReturnedToHandCount",
        controller: "friendly",
        comparison: { operator: "gte", value: 1 },
      },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "static",
      text: "25: Shadowlight Clash cards get +0/+1 and Torment.",
      healthThreshold: 25,
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          zones: ["clash"],
          nameIncludes: "Shadowlight",
        },
        defense: 1,
      },
      grantKeyword: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          zones: ["clash"],
          nameIncludes: "Shadowlight",
        },
        keyword: "torment",
      },
    },
    {
      kind: "activated",
      text: "15: Once per turn, during your Primary Phase, engage this Contender to flip.",
      phase: "primary",
      oncePerTurn: true,
      oncePerTurnKey: "shadowlight-engage-flip",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 15 },
      },
      cost: { kind: "engage", target: { type: "self" } },
      effects: [{ type: "flipContender", controller: "friendly" }],
    },
  ],
});

import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/clarity-deadly-duelist.generated.ts";

export const ClarityDeadlyDuelist = defineCard(acPrintedCard, {
  otherFaceId: "ac-ac5-061",
  startingFaceId: "ac-ac5-061",
  abilities: [
    {
      kind: "static",
      text: "Clash cards deal one more clash damage to this Contender.",
      damageAdjustment: { damageType: "clash", receivedFrom: "clash", amount: 1 },
    },
    {
      kind: "activated",
      text: "Banish a card in your Oblivion to flip from Duelist once a turn.",
      phase: "primary",
      oncePerTurn: true,
      oncePerTurnKey: "clarity-flip",
      condition: {
        type: "allOf",
        conditions: [
          {
            type: "contenderHealth",
            controller: "friendly",
            comparison: { operator: "lte", value: 20 },
          },
          {
            type: "cardCount",
            target: { type: "card", zones: ["oblivion"], controller: "friendly" },
            comparison: { operator: "gte", value: 1 },
          },
        ],
      },
      effects: [
        {
          type: "selectCards",
          target: { type: "card", zones: ["oblivion"], controller: "friendly" },
          min: 1,
          max: 1,
          then: [
            { type: "banish", target: { type: "selected", zones: ["oblivion"] } },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [{ type: "flipContender", controller: "friendly" }],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "After clash damage to the opposing Contender, replay a non-Buff Action for BW less until next turn, banishing it on resolution.",
      trigger: { event: "dealtClashDamageToContender" },
      optional: true,
      effects: [
        {
          type: "grantPlayFromOblivion",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            cardTypes: ["action"],
            excludeSubtypes: ["clash-buff"],
            chosen: true,
          },
          untilNextTurn: true,
          reducePips: ["black", "white"],
          banishOnResolution: true,
        },
      ],
    },
    {
      kind: "static",
      text: "Prevent opposing effects from sending engaged friendly Clash cards to Oblivion at 12 or below.",
      healthThreshold: 12,
      moveGuard: {
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          cardTypes: ["clash"],
          status: "engaged",
        },
        opponentsOnly: true,
        destinations: ["oblivion"],
      },
    },
  ],
});

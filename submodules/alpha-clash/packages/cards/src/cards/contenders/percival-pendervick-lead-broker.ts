import { ILLICIT_GOODS } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/percival-pendervick-lead-broker.generated.ts";
import { outnumbered } from "../../authoring/nexus.ts";
export const PercivalPendervickLeadBroker = defineCard(acPrintedCard, {
  symbols: ["sentinel"],
  abilities: [
    {
      kind: "triggered",
      text: "Ready a friendly resource for each card you give an opponent.",
      healthThreshold: 30,
      trigger: { event: "gaveControl" },
      effects: [
        {
          type: "selectCards",
          prompt: "Ready a resource",
          min: 1,
          max: 1,
          target: { type: "card", zones: ["resource"], controller: "friendly", status: "engaged" },
          then: [{ type: "ready", target: { type: "selected" } }],
        },
      ],
    },
    {
      kind: "activated",
      action: true,
      text: "The opposing player creates an Illicit Goods.",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 30 },
      },
      effects: [{ type: "createTokens", token: ILLICIT_GOODS, controller: "opponent", amount: 1 }],
    },
    {
      kind: "static",
      text: "Gain one defense while the opponent controls more Clash cards.",
      healthThreshold: 20,
      condition: {
        type: "compareClashCardCounts",
        controller: "friendly",
        operator: "lt",
        comparedTo: "opponent",
      },
      statMod: { target: { type: "self" }, defense: 1 },
    },
    {
      kind: "activated",
      text: "Counter an attack. With fewer Accessories, detach the attacker's attachments. With fewer hand cards, draw.",
      counter: "attack",
      cost: { kind: "engage", target: { type: "source" } },
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 20 },
      },
      effects: [
        {
          type: "conditional",
          condition: outnumbered,
          then: [
            {
              type: "detach",
              target: {
                type: "card",
                zones: ["clash", "contender"],
                controller: "opponent",
                attacking: true,
                chosen: true,
              },
              attachedWeapons: true,
            },
          ],
        },
        {
          type: "conditional",
          condition: {
            type: "compareCounts",
            left: { type: "card", zones: ["hand"], controller: "friendly" },
            right: { type: "card", zones: ["hand"], controller: "opponent" },
            operator: "lt",
          },
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});

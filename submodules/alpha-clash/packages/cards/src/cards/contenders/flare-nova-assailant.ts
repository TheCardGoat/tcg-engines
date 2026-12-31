import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/flare-nova-assailant.generated.ts";

import { NOVA_TOKEN, NOVA_TOKEN_NAMES } from "../../authoring/tokens.ts";
export const FlareNovaAssailant = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "For one or more opposing Clash cards defeated by non-clash damage, deal one to target Contender and create a Nova.",
      healthThreshold: 30,
      trigger: { event: "defeated", firstNonClashDefeatInBatch: true },
      observer: { controller: "opponent", cardTypes: ["clash"] },
      effects: [
        {
          type: "dealDamage",
          amount: 1,
          target: { type: "contender", controller: "any", chosen: true },
          damageType: "non-clash",
        },
        { type: "createTokens", token: NOVA_TOKEN, amount: 1, controller: "friendly" },
      ],
    },
    {
      kind: "activated",
      text: "At 15 or below, engage and send a Nova to grant Flight to a friendly Clash this turn.",
      phase: "primary",
      oncePerTurn: true,
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 15 },
      },
      cost: { kind: "engage", target: { type: "source" } },
      sendCost: {
        amount: 1,
        target: {
          type: "card",
          zones: ["accessory"],
          cardTypes: ["accessory"],
          subtypes: ["relic"],
          controller: "friendly",
          tokenOnly: true,
          exactNames: NOVA_TOKEN_NAMES,
        },
      },
      effects: [
        {
          type: "gainKeyword",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "friendly",
            cardTypes: ["clash"],
            chosen: true,
          },
          keyword: "flight",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});

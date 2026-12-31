import { NOVA_TOKEN_NAMES } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/supernova.generated.ts";
export const Supernova = defineCard(acPrintedCard, {
  additionalSend: {
    amount: 7,
    target: {
      type: "card",
      controller: "friendly",
      tokenOnly: true,
      exactNames: NOVA_TOKEN_NAMES,
      zones: ["accessory", "clash"],
    },
  },
  selfCostReduction: {
    optional: true,
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        zones: ["clash"],
        nameIncludes: "Flare",
      },
      comparison: { operator: "gte", value: 2 },
    },
    pips: { red: 1 },
  },
  effects: [{ type: "draw", controller: "friendly", amount: 2 }],
  modeCount: 2,
  modes: [
    {
      label: "Deal seven damage to target Contender",
      effects: [
        {
          type: "dealDamage",
          target: { type: "contender", controller: "any", chosen: true },
          amount: 7,
          damageType: "non-clash",
        },
      ],
    },
    {
      label: "Send all Clash cards to Oblivion",
      effects: [
        {
          type: "sendToOblivion",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
        },
      ],
    },
    {
      label: "Send all Accessories to Oblivion",
      effects: [
        {
          type: "sendToOblivion",
          target: { type: "card", cardTypes: ["accessory"], zones: ["accessory", "clash"] },
        },
      ],
    },
    {
      label: "Send all Clashgrounds to Oblivion and forbid further Clashground plays",
      effects: [
        {
          type: "sendToOblivion",
          target: { type: "card", cardTypes: ["clashground"], zones: ["clashground"] },
        },
        { type: "forbidClashgroundPlays" },
      ],
    },
  ],
});

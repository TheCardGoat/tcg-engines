import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/i-am-chaos.generated.ts";

export const IAmChaos = defineCard(acPrintedCard, {
  selfCostReduction: {
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["contender"],
        zones: ["contender"],
        characterName: "War",
      },
      comparison: { operator: "gte", value: 1 },
    },
    pips: { red: 1 },
  },
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "declared",
        index: 0,
        selector: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          zones: ["clash"],
          tokenOnly: true,
          chosen: true,
        },
      },
    },
    {
      type: "dealDamage",
      amount: 2,
      damageType: "non-clash",
      target: {
        type: "declared",
        index: 1,
        selector: { type: "contenderOrClash", controller: "any", chosen: true },
      },
    },
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        {
          type: "createTokens",
          controller: "friendly",
          amount: 2,
          token: {
            name: "War Minion",
            cardType: "clash",
            colors: ["red"],
            affiliation: "harbinger",
            attack: 1,
            defense: 1,
          },
        },
      ],
    },
  ],
});

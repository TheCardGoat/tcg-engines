import { SYNTHORIAN } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/amalgamight-synthorian-guardian.generated.ts";

export const AmalgamightSynthorianGuardian = defineCard(acPrintedCard, {
  symbols: ["sentinel"],
  otherFaceId: "ac-ac8-034",
  startingFaceId: "ac-ac8-108",
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "startOfTurn" },
      optional: true,
      text: "At the start of your turn, you may flip this.",
      effects: [{ type: "flipContender", controller: "friendly" }],
    },
    {
      kind: "activated",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 25 },
      },
      text: "Engage, discard a card and create a Synthorian.",
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        { type: "discard", controller: "friendly", amount: 1 },
        {
          type: "conditional",
          condition: { type: "discardedCountAtLeast", value: 1 },
          then: [{ type: "createTokens", token: SYNTHORIAN, amount: 1 }],
        },
      ],
    },
    {
      kind: "activated",
      action: true,
      text: "Draw if you have fewer cards in hand than friendly Synthoria Clash cards.",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 25 },
      },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "compareCounts",
            left: { type: "card", zones: ["hand"], controller: "friendly" },
            right: {
              type: "card",
              zones: ["clash"],
              controller: "friendly",
              cardTypes: ["clash"],
              planets: ["Synthoria"],
            },
            operator: "lt",
          },
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
    {
      kind: "activated",
      counter: "attack",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 12 },
      },
      text: "Counter - Attack: You may send a Weapon to Oblivion, then put a Weapon or Graft card into play attached from hand.",
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            zones: ["clash", "accessory"],
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon", "contender-weapon"],
          },
          min: 0,
          max: 1,
          moveRequirement: "sendOblivion",
          then: [
            { type: "sendToOblivion", target: { type: "selected" } },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "optionalAttach",
                  fromHandIncludingGraft: true,
                  weapon: {
                    type: "card",
                    zones: ["hand"],
                    controller: "friendly",
                    cardTypes: ["clash", "accessory"],
                  },
                  host: {
                    type: "card",
                    zones: ["clash", "contender"],
                    controller: "friendly",
                    cardTypes: ["clash", "contender"],
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});

import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/master-zephyrion-loyal-companion.generated.ts";
const chosenRogue = {
  type: "card",
  zones: ["clash"],
  cardTypes: ["clash"],
  affiliations: ["rogue"],
  chosen: true,
} as const;
export const MasterZephyrionLoyalCompanion = defineCard(acPrintedCard, {
  symbols: ["sentinel"],
  abilities: [
    {
      kind: "static",
      text: "This Contender can Obstruct.",
      healthThreshold: 30,
      canObstructAsContender: true,
    },
    {
      kind: "triggered",
      text: "When obstructing, draw a card. You may discard a card to prevent damage equal to its resource cost if it is a Clashground.",
      trigger: { event: "obstructDeclared" },
      condition: { type: "isObstructor" },
      effects: [
        { type: "draw", controller: "friendly", amount: 1 },
        {
          type: "optional",
          prompt:
            "Discard a card? If it is a Clashground, prevent damage equal to its cost this clash.",
          effects: [
            { type: "discard", controller: "friendly", amount: 1, bind: "discarded" },
            {
              type: "conditional",
              condition: {
                type: "boundCardType",
                binding: "discarded",
                cardTypes: ["clashground"],
              },
              then: [
                {
                  type: "preventNextDamage",
                  target: { type: "source" },
                  damageType: "any",
                  duration: "endOfClash",
                  amount: {
                    type: "boundProperty",
                    binding: "discarded",
                    property: "resourceCostTotal",
                  },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      healthThreshold: 20,
      text: "On playing a Clashground, give a Rogue its cost in attack and defense for the turn and Daunting until attacked or your next turn.",
      trigger: { event: "cardPlayed", cardType: "clashground" },
      observer: { controller: "friendly", cardTypes: ["clashground"] },
      effects: [
        {
          type: "withX",
          amount: { type: "eventCardProperty", property: "resourceCostTotal" },
          effects: [
            {
              type: "modifyStats",
              target: chosenRogue,
              attack: { type: "declaredX" },
              defense: { type: "declaredX" },
              duration: "endOfTurn",
            },
            {
              type: "gainKeyword",
              target: chosenRogue,
              keyword: "daunting",
              duration: "startOfGrantedNextTurn",
              untilAttacked: true,
            },
          ],
        },
      ],
    },
  ],
});

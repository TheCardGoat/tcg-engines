import type { CharacterCard } from "@tcg/op-types";
import { op02Helmeppo113I18n } from "./op02-113-helmeppo.i18n.ts";

export const op02Helmeppo113: CharacterCard = {
  id: "OP02-113",
  canonicalId: "OP02-113",
  slug: "helmeppo/op02-113",
  name: "Helmeppo",
  printings: [
    {
      id: "OP02-113",
      artId: "OP02-113",
      setCode: "OP02",
      collectorNumber: "113",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-113.jpg",
    },
    {
      id: "OP02-113_r1",
      artId: "OP02-113_r1",
      setCode: "OP02",
      collectorNumber: "113",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-113_r1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "UC",
  setId: "OP02",
  cost: 3,
  power: 3000,
  counter: 1000,
  traits: ["Navy"],
  attribute: "slash",
  effect:
    "[When Attacking] Give up to 1 of your opponent's Characters -2 cost during this turn. Then, if there is a Character with a cost of 0, this Character gains +2000 power during this battle. [Trigger] Play this card.",
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        actions: [
          {
            action: "modifyCost",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: -2,
            duration: "thisTurn",
          },
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            value: 2000,
            duration: "thisBattle",
            condition: {
              condition: "existsOnField",
              zone: "character",
              filters: [
                {
                  filter: "cost",
                  comparison: "eq",
                  value: 0,
                },
              ],
            },
          },
        ],
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "playThisCard",
          },
        ],
      },
    ],
  },
  i18n: op02Helmeppo113I18n,
};

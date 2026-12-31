import type { CharacterCard } from "@tcg/op-types";
import { op07MonkeyDLuffy109I18n } from "./op07-109-monkey-d-luffy.i18n.ts";

export const op07MonkeyDLuffy109: CharacterCard = {
  id: "OP07-109",
  canonicalId: "OP07-109",
  slug: "monkey-d-luffy/op07-109",
  name: "Monkey.D.Luffy",
  printings: [
    {
      id: "OP07-109",
      artId: "OP07-109",
      setCode: "OP07",
      collectorNumber: "109",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-109.jpg",
    },
    {
      id: "OP07-109_p1",
      artId: "OP07-109_p1",
      setCode: "OP07",
      collectorNumber: "109",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-109_p1.jpg",
    },
    {
      id: "OP07-109_p2",
      artId: "OP07-109_p2",
      setCode: "OP07",
      collectorNumber: "109",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-109_p2.jpg",
    },
    {
      id: "OP07-109_r1",
      artId: "OP07-109_r1",
      setCode: "OP07",
      collectorNumber: "109",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-109_r1.jpg",
    },
    {
      id: "OP07-109_p3",
      artId: "OP07-109_p3",
      setCode: "OP07",
      collectorNumber: "109",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-109_p3.png",
    },
    {
      id: "OP07-109_p4",
      artId: "OP07-109_p4",
      setCode: "OP07",
      collectorNumber: "109",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-109_p4.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "SR",
  setId: "OP07",
  cost: 5,
  power: 6000,
  counter: 1000,
  traits: ["The Four Emperors", "Egghead", "Straw Hat Crew"],
  attribute: "strike",

  effect:
    "[Activate: Main] You may trash this Character: If you have 2 or less Life cards, K.O. up to 1 of your opponent's Characters with a cost of 4 or less. Then, draw 1 card. [Trigger] K.O. up to 1 of your opponent's Characters with a cost of 4 or less.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        postCostConditions: [
          {
            condition: "lifeCount",
            player: "self",
            comparison: "lte",
            value: 2,
          },
        ],
        costs: [
          {
            cost: "trashThisCard",
          },
        ],
        actions: [
          {
            action: "ko",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 4,
                },
              ],
            },
          },
          {
            action: "draw",
            player: "self",
            amount: 1,
          },
        ],
        optional: true,
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "ko",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 4,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: op07MonkeyDLuffy109I18n,
};

import type { CharacterCard } from "@tcg/op-types";
import { op01Izo033I18n } from "./op01-033-izo.i18n.ts";

export const op01Izo033: CharacterCard = {
  id: "OP01-033",
  canonicalId: "OP01-033",
  slug: "izo/op01-033",
  name: "Izo",
  printings: [
    {
      id: "OP01-033",
      artId: "OP01-033",
      setCode: "OP01",
      collectorNumber: "033",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-033.jpg",
    },
    {
      id: "OP01-033_p3",
      artId: "OP01-033_p3",
      setCode: "OP01",
      collectorNumber: "033",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-033_p3.jpg",
    },
    {
      id: "OP01-033_p5",
      artId: "OP01-033_p5",
      setCode: "OP01",
      collectorNumber: "033",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-033_p5.jpg",
    },
    {
      id: "OP01-033_r1",
      artId: "OP01-033_r1",
      setCode: "OP01",
      collectorNumber: "033",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-033_r1.jpg",
    },
    {
      id: "OP01-033_p1",
      artId: "OP01-033_p1",
      setCode: "OP01",
      collectorNumber: "033",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-033_p1.png",
    },
    {
      id: "OP01-033_p4",
      artId: "OP01-033_p4",
      setCode: "OP01",
      collectorNumber: "033",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-033_p4.png",
    },
    {
      id: "OP01-033_p6",
      artId: "OP01-033_p6",
      setCode: "OP01",
      collectorNumber: "033",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-033_p6.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "UC",
  setId: "OP01",
  cost: 3,
  power: 3000,
  counter: 2000,
  traits: ["Land of Wano", "Former Whitebeard Pirates"],
  attribute: "ranged",
  effect:
    "[On Play] Rest up to 1 of your opponent's Characters with a cost of 4 or less.  This card has been officially errata'd.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "rest",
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
  i18n: op01Izo033I18n,
};

import type { CharacterCard } from "@tcg/op-types";
import { op11Zeus106I18n } from "./op11-106-zeus.i18n.ts";

export const op11Zeus106: CharacterCard = {
  id: "OP11-106",
  canonicalId: "OP11-106",
  slug: "zeus",
  name: "Zeus",
  printings: [
    {
      id: "OP11-106",
      artId: "OP11-106",
      setCode: "OP11",
      collectorNumber: "106",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP11-106.jpg",
    },
    {
      id: "OP11-106_p1",
      artId: "OP11-106_p1",
      setCode: "OP11",
      collectorNumber: "106",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP11-106_p1.jpg",
    },
    {
      id: "OP11-106_p2",
      artId: "OP11-106_p2",
      setCode: "OP11",
      collectorNumber: "106",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP11-106_p2.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "R",
  setId: "OP11",
  cost: 2,
  power: 2000,
  counter: 2000,
  traits: ["Homies", "Big Mom Pirates"],
  attribute: "special",
  effect:
    "[On Play] You may add 1 card from the top or bottom of your Life cards to your hand: K.O. up to 1 of your opponent's Characters with a cost of 5 or less.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "addLifeToHand",
            amount: 1,
            position: "choice",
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
                  value: 5,
                },
              ],
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op11Zeus106I18n,
};

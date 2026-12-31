import type { CharacterCard } from "@tcg/op-types";
import { op06Perona093I18n } from "./op06-093-perona.i18n.ts";

export const op06Perona093: CharacterCard = {
  id: "OP06-093",
  canonicalId: "OP06-093",
  slug: "perona/op06-093",
  name: "Perona",
  printings: [
    {
      id: "OP06-093",
      artId: "OP06-093",
      setCode: "OP06",
      collectorNumber: "093",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-093.jpg",
    },
    {
      id: "OP06-093_p1",
      artId: "OP06-093_p1",
      setCode: "OP06",
      collectorNumber: "093",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-093_p1.jpg",
    },
    {
      id: "OP06-093_p5",
      artId: "OP06-093_p5",
      setCode: "OP06",
      collectorNumber: "093",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-093_p5.jpg",
    },
    {
      id: "OP06-093_p3",
      artId: "OP06-093_p3",
      setCode: "OP06",
      collectorNumber: "093",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-093_p3.png",
    },
    {
      id: "OP06-093_p4",
      artId: "OP06-093_p4",
      setCode: "OP06",
      collectorNumber: "093",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-093_p4.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "SR",
  setId: "OP06",
  cost: 4,
  power: 5000,
  counter: 2000,
  traits: ["Thriller Bark Pirates"],
  attribute: "special",

  effect:
    "[On Play] If your opponent has 5 or more cards in their hand, choose one:\n• Your opponent trashes 1 card from their hand.\n• Give up to 1 of your opponent's Characters -3 cost during this turn.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "handCount",
            player: "opponent",
            comparison: "gte",
            value: 5,
          },
        ],
        actions: [
          {
            action: "choice",
            options: [
              [
                {
                  action: "trashFromHand",
                  player: "opponent",
                  amount: 1,
                },
              ],
              [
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
                  value: -3,
                  duration: "thisTurn",
                },
              ],
            ],
          },
        ],
      },
    ],
  },
  i18n: op06Perona093I18n,
};

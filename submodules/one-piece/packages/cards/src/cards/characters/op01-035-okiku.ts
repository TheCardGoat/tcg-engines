import type { CharacterCard } from "@tcg/op-types";
import { op01Okiku035I18n } from "./op01-035-okiku.i18n.ts";

export const op01Okiku035: CharacterCard = {
  id: "OP01-035",
  canonicalId: "OP01-035",
  slug: "okiku",
  name: "Okiku",
  printings: [
    {
      id: "OP01-035",
      artId: "OP01-035",
      setCode: "OP01",
      collectorNumber: "035",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-035.jpg",
    },
    {
      id: "OP01-035_p2",
      artId: "OP01-035_p2",
      setCode: "OP01",
      collectorNumber: "035",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-035_p2.jpg",
    },
    {
      id: "OP01-035_p1",
      artId: "OP01-035_p1",
      setCode: "OP01",
      collectorNumber: "035",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-035_p1.png",
    },
    {
      id: "OP01-035_p3",
      artId: "OP01-035_p3",
      setCode: "OP01",
      collectorNumber: "035",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-035_p3.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "R",
  setId: "OP01",
  cost: 3,
  power: 5000,
  traits: ["Land of Wano", "The Akazaya Nine"],
  attribute: "slash",
  effect:
    "[DON!! x1] [When Attacking] [Once Per Turn] Rest up to 1 of your opponent's Characters with a cost of 5 or less.  This card has been officially errata'd.",
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
        ],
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
                  value: 5,
                },
              ],
            },
          },
        ],
        oncePerTurn: true,
      },
    ],
  },
  i18n: op01Okiku035I18n,
};

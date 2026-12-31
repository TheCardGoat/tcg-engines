import type { CharacterCard } from "@tcg/op-types";
import { op10Perona092I18n } from "./op10-092-perona.i18n.ts";

export const op10Perona092: CharacterCard = {
  id: "OP10-092",
  canonicalId: "OP10-092",
  slug: "perona/op10-092",
  name: "Perona",
  printings: [
    {
      id: "OP10-092",
      artId: "OP10-092",
      setCode: "OP10",
      collectorNumber: "092",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-092.jpg",
    },
    {
      id: "OP10-092_p1",
      artId: "OP10-092_p1",
      setCode: "OP10",
      collectorNumber: "092",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-092_p1.png",
    },
    {
      id: "OP10-092_p2",
      artId: "OP10-092_p2",
      setCode: "OP10",
      collectorNumber: "092",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-092_p2.png",
    },
    {
      id: "OP10-092_p3",
      artId: "OP10-092_p3",
      setCode: "OP10",
      collectorNumber: "092",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-092_p3.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "C",
  setId: "OP10",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Thriller Bark Pirates"],
  attribute: "special",
  effect:
    '[Activate: Main] [Once Per Turn] You may place 2 "Thriller Bark Pirates" type cards from your trash at the bottom of your deck in any order: Up to 1 of your Characters other than [Perona] gains +2000 power during this turn.',
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "returnTrashToDeck",
            amount: 2,
            position: "bottom",
            filters: [
              {
                filter: "trait",
                value: "Thriller Bark Pirates",
                match: "exact",
              },
            ],
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "excludeName",
                  value: "Perona",
                },
              ],
            },
            value: 2000,
            duration: "thisTurn",
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
  },
  i18n: op10Perona092I18n,
};

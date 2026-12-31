import type { CharacterCard } from "@tcg/op-types";
import { op07Moda014I18n } from "./op07-014-moda.i18n.ts";

export const op07Moda014: CharacterCard = {
  id: "OP07-014",
  canonicalId: "OP07-014",
  slug: "moda",
  name: "Moda",
  printings: [
    {
      id: "OP07-014",
      artId: "OP07-014",
      setCode: "OP07",
      collectorNumber: "014",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-014.jpg",
    },
    {
      id: "OP07-014_r1",
      artId: "OP07-014_r1",
      setCode: "OP07",
      collectorNumber: "014",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-014_r1.jpg",
    },
    {
      id: "OP07-014_r1_LLH4ouU",
      artId: "OP07-014_r1_LLH4ouU",
      setCode: "OP07",
      collectorNumber: "014",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-014.jpg",
    },
    {
      id: "OP07-014_p1",
      artId: "OP07-014_p1",
      setCode: "OP07",
      collectorNumber: "014",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-014_p1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "UC",
  setId: "OP07",
  cost: 1,
  power: 0,
  counter: 2000,
  traits: ["Lulucia Kingdom"],
  attribute: "wisdom",
  effect:
    "[Your Turn][On Play] Up to 1 of your [Portgas.D.Ace] cards gains +2000 power during this turn.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "turn",
            value: "your",
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "name",
                  value: "Portgas.D.Ace",
                },
              ],
            },
            value: 2000,
            duration: "thisTurn",
          },
        ],
      },
    ],
  },
  i18n: op07Moda014I18n,
};

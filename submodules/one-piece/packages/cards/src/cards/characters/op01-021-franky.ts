import type { CharacterCard } from "@tcg/op-types";
import { op01Franky021I18n } from "./op01-021-franky.i18n.ts";

export const op01Franky021: CharacterCard = {
  id: "OP01-021",
  canonicalId: "OP01-021",
  slug: "franky/op01-021",
  name: "Franky",
  printings: [
    {
      id: "OP01-021",
      artId: "OP01-021",
      setCode: "OP01",
      collectorNumber: "021",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-021.jpg",
    },
    {
      id: "OP01-021_p1",
      artId: "OP01-021_p1",
      setCode: "OP01",
      collectorNumber: "021",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-021_p1.png",
    },
    {
      id: "OP01-021_p2",
      artId: "OP01-021_p2",
      setCode: "OP01",
      collectorNumber: "021",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-021_p2.png",
    },
    {
      id: "OP01-021_p3",
      artId: "OP01-021_p3",
      setCode: "OP01",
      collectorNumber: "021",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-021_p3.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "UC",
  setId: "OP01",
  cost: 3,
  power: 4000,
  traits: ["Straw Hat Crew"],
  attribute: "ranged",
  effect: "[DON!! x1] This Character can also attack your opponent's active Characters.",
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "canAttackActive",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: op01Franky021I18n,
};

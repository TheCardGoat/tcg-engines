import type { CharacterCard } from "@tcg/op-types";
import { op05ZoroJuurou067I18n } from "./op05-067-zoro-juurou.i18n.ts";

export const op05ZoroJuurou067: CharacterCard = {
  id: "OP05-067",
  canonicalId: "OP05-067",
  slug: "zoro-juurou",
  name: "Zoro-Juurou",
  printings: [
    {
      id: "OP05-067",
      artId: "OP05-067",
      setCode: "OP05",
      collectorNumber: "067",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-067.jpg",
    },
    {
      id: "OP05-067_p1",
      artId: "OP05-067_p1",
      setCode: "OP05",
      collectorNumber: "067",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-067_p1.jpg",
    },
    {
      id: "OP05-067_p4",
      artId: "OP05-067_p4",
      setCode: "OP05",
      collectorNumber: "067",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-067_p4.jpg",
    },
    {
      id: "OP05-067_p2",
      artId: "OP05-067_p2",
      setCode: "OP05",
      collectorNumber: "067",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-067_p2.png",
    },
    {
      id: "OP05-067_p5",
      artId: "OP05-067_p5",
      setCode: "OP05",
      collectorNumber: "067",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-067_p5.png",
    },
    {
      id: "OP05-067_p6",
      artId: "OP05-067_p6",
      setCode: "OP05",
      collectorNumber: "067",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-067_p6.png",
    },
    {
      id: "OP05-067_r1",
      artId: "OP05-067_r1",
      setCode: "OP05",
      collectorNumber: "067",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-067_r1.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "R",
  setId: "OP05",
  cost: 3,
  power: 4000,
  counter: 1000,
  traits: ["Straw Hat Crew"],
  attribute: "slash",

  effect:
    "[When Attacking] If you have 3 or less Life cards, add up to 1 DON!! card from your DON!! deck and set it as active.",
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        conditions: [
          {
            condition: "lifeCount",
            player: "self",
            comparison: "lte",
            value: 3,
          },
        ],
        actions: [
          {
            action: "addDon",
            count: {
              amount: 1,
              upTo: true,
            },
            state: "active",
          },
        ],
      },
    ],
  },
  i18n: op05ZoroJuurou067I18n,
};

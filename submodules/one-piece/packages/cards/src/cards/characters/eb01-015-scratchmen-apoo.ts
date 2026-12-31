import type { CharacterCard } from "@tcg/op-types";
import { eb01ScratchmenApoo015I18n } from "./eb01-015-scratchmen-apoo.i18n.ts";

export const eb01ScratchmenApoo015: CharacterCard = {
  id: "EB01-015",
  canonicalId: "EB01-015",
  slug: "scratchmen-apoo/eb01-015",
  name: "Scratchmen Apoo",
  printings: [
    {
      id: "EB01-015",
      artId: "EB01-015",
      setCode: "EB01",
      collectorNumber: "015",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB01-015.jpg",
    },
    {
      id: "EB01-015_p1",
      artId: "EB01-015_p1",
      setCode: "EB01",
      collectorNumber: "015",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB01-015_p1.jpg",
    },
    {
      id: "EB01-015_r1",
      artId: "EB01-015_r1",
      setCode: "EB01",
      collectorNumber: "015",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB01-015_r1.jpg",
    },
    {
      id: "EB01-015_p2",
      artId: "EB01-015_p2",
      setCode: "EB01",
      collectorNumber: "015",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB01-015_p2.png",
    },
    {
      id: "EB01-015_p3",
      artId: "EB01-015_p3",
      setCode: "EB01",
      collectorNumber: "015",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB01-015_p3.png",
    },
    {
      id: "EB01-015_p4",
      artId: "EB01-015_p4",
      setCode: "EB01",
      collectorNumber: "015",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB01-015_p4.png",
    },
    {
      id: "EB01-015_p5",
      artId: "EB01-015_p5",
      setCode: "EB01",
      collectorNumber: "015",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB01-015_p5.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "R",
  setId: "EB01",
  cost: 1,
  power: 1000,
  counter: 2000,
  traits: ["Supernovas", "On-Air Pirates"],
  attribute: "special",
  effect: "[On Play] Rest up to 1 of your opponent's Characters with a cost of 2 or less.",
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
                  value: 2,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: eb01ScratchmenApoo015I18n,
};

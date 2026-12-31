import type { CharacterCard } from "@tcg/op-types";
import { op02Tsuru106I18n } from "./op02-106-tsuru.i18n.ts";

export const op02Tsuru106: CharacterCard = {
  id: "OP02-106",
  canonicalId: "OP02-106",
  slug: "tsuru/op02-106",
  name: "Tsuru",
  printings: [
    {
      id: "OP02-106",
      artId: "OP02-106",
      setCode: "OP02",
      collectorNumber: "106",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-106.jpg",
    },
    {
      id: "OP02-106_p4",
      artId: "OP02-106_p4",
      setCode: "OP02",
      collectorNumber: "106",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-106_p4.jpg",
    },
    {
      id: "OP02-106_p5",
      artId: "OP02-106_p5",
      setCode: "OP02",
      collectorNumber: "106",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-106_p5.jpg",
      label: "Tsuru (Full Art)",
    },
    {
      id: "OP02-106_r2",
      artId: "OP02-106_r2",
      setCode: "OP02",
      collectorNumber: "106",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-106_r2.jpg",
      label: "Tsuru (Reprint)",
    },
    {
      id: "OP02-106_p1",
      artId: "OP02-106_p1",
      setCode: "OP02",
      collectorNumber: "106",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-106_p1.png",
    },
    {
      id: "OP02-106_p6",
      artId: "OP02-106_p6",
      setCode: "OP02",
      collectorNumber: "106",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-106_p6.png",
    },
    {
      id: "OP02-106_r1",
      artId: "OP02-106_r1",
      setCode: "OP02",
      collectorNumber: "106",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-106_r1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "UC",
  setId: "OP02",
  cost: 1,
  power: 0,
  counter: 2000,
  traits: ["Navy"],
  attribute: "wisdom",
  effect: "[On Play] Give up to 1 of your opponent's Characters -2 cost during this turn.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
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
            value: -2,
            duration: "thisTurn",
          },
        ],
      },
    ],
  },
  i18n: op02Tsuru106I18n,
};

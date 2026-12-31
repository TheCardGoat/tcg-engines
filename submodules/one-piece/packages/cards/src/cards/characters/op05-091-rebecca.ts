import type { CharacterCard } from "@tcg/op-types";
import { op05Rebecca091I18n } from "./op05-091-rebecca.i18n.ts";

export const op05Rebecca091: CharacterCard = {
  id: "OP05-091",
  canonicalId: "OP05-091",
  slug: "rebecca/op05-091",
  name: "Rebecca",
  printings: [
    {
      id: "OP05-091",
      artId: "OP05-091",
      setCode: "OP05",
      collectorNumber: "091",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-091.jpg",
    },
    {
      id: "OP05-091_p1",
      artId: "OP05-091_p1",
      setCode: "OP05",
      collectorNumber: "091",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-091_p1.jpg",
    },
    {
      id: "OP05-091_p2",
      artId: "OP05-091_p2",
      setCode: "OP05",
      collectorNumber: "091",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-091_p2.jpg",
    },
    {
      id: "OP05-091_r1",
      artId: "OP05-091_r1",
      setCode: "OP05",
      collectorNumber: "091",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-091_r1.jpg",
    },
    {
      id: "OP05-091_p3",
      artId: "OP05-091_p3",
      setCode: "OP05",
      collectorNumber: "091",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-091_p3.png",
    },
    {
      id: "OP05-091_p4",
      artId: "OP05-091_p4",
      setCode: "OP05",
      collectorNumber: "091",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-091_p4.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "SR",
  setId: "OP05",
  cost: 4,
  power: 0,
  counter: 1000,
  traits: ["Dressrosa"],
  attribute: "wisdom",

  effect:
    "[Blocker] [On Play] Add up to 1 black Character card with a cost of 3 to 7 other than [Rebecca] from your trash to your hand. Then, play up to 1 black Character card with a cost of 3 or less from your hand rested.",
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "self",
              zones: ["trash"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "color",
                  value: "black",
                },
                {
                  filter: "cardCategory",
                  value: "character",
                },
                {
                  filter: "excludeName",
                  value: "Rebecca",
                },
                {
                  filter: "cost",
                  comparison: "gte",
                  value: 3,
                },
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 7,
                },
              ],
            },
          },
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand",
            },
            count: {
              amount: 1,
              upTo: true,
            },
            filters: [
              {
                filter: "cost",
                comparison: "lte",
                value: 3,
              },
              {
                filter: "color",
                value: "black",
              },
              {
                filter: "cardCategory",
                value: "character",
              },
            ],
            playState: "rested",
          },
        ],
      },
    ],
  },
  i18n: op05Rebecca091I18n,
};

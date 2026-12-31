import type { EventCard } from "@tcg/op-types";
import { op05ElThor114I18n } from "./op05-114-el-thor.i18n.ts";

export const op05ElThor114: EventCard = {
  id: "OP05-114",
  canonicalId: "OP05-114",
  slug: "el-thor",
  name: "El Thor",
  printings: [
    {
      id: "OP05-114",
      artId: "OP05-114",
      setCode: "OP05",
      collectorNumber: "114",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-114.jpg",
    },
    {
      id: "OP05-114_p2",
      artId: "OP05-114_p2",
      setCode: "OP05",
      collectorNumber: "114",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-114_p2.jpg",
    },
    {
      id: "OP05-114_p3",
      artId: "OP05-114_p3",
      setCode: "OP05",
      collectorNumber: "114",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-114_p3.jpg",
      label: "El Thor (Textured Foil)",
    },
    {
      id: "OP05-114_r1",
      artId: "OP05-114_r1",
      setCode: "OP05",
      collectorNumber: "114",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-114_r1.png",
    },
  ],
  cardType: "event",
  color: ["yellow"],
  rarity: "UC",
  setId: "OP05",
  cost: 1,
  traits: ["Sky Island"],
  effect:
    "[Counter] Up to 1 of your Leader or Character cards gains +2000 power during this battle. Then, if your opponent has 2 or less Life cards, that card gains an additional +2000 power during this battle. [Trigger] K.O. up to 1 of your opponent's Characters with a cost equal to or less than the number of your opponent's Life Cards.",
  effects: {
    effects: [
      {
        trigger: "counter",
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
            },
            value: 2000,
            duration: "thisBattle",
          },
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: 2000,
            duration: "thisBattle",
            previousActionTargets: true,
            condition: {
              condition: "lifeCount",
              player: "opponent",
              comparison: "lte",
              value: 2,
            },
          },
        ],
      },
      {
        trigger: "trigger",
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
                  filter: "dynamicCost",
                  comparison: "lte",
                  source: "opponentLifeCount",
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: op05ElThor114I18n,
};

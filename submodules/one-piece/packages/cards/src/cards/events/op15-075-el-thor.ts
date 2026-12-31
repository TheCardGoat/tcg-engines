import type { EventCard } from "@tcg/op-types";
import { op15ElThor075I18n } from "./op15-075-el-thor.i18n.ts";

export const op15ElThor075: EventCard = {
  id: "OP15-075",
  canonicalId: "OP15-075",
  slug: "el-thor/op15-075",
  name: "El Thor",
  printings: [
    {
      id: "OP15-075",
      artId: "OP15-075",
      setCode: "OP15",
      collectorNumber: "075",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP15-075_59TqCZv.jpg",
    },
    {
      id: "OP15-075_p1",
      artId: "OP15-075_p1",
      setCode: "OP15",
      collectorNumber: "075",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP15-075_p1.png",
    },
  ],
  cardType: "event",
  color: ["purple"],
  rarity: "UC",
  setId: "OP15",
  cost: 0,
  traits: ["Sky Island"],
  effect:
    "[Main] DON!! -1: If your Leader is [Enel], up to 1 of your Leader or Character cards gains +1000 power during this turn. Then, K.O. up to 1 of your opponent's Characters with 3000 power or less.\n[Counter] Up to 1 of your [Enel] cards gains +2000 power during this battle.",
  effects: {
    effects: [
      {
        trigger: "main",
        optional: true,
        costs: [
          {
            cost: "returnDon",
            amount: 1,
          },
        ],
        postCostConditions: [{ condition: "leaderName", name: "Enel" }],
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
            value: 1000,
            duration: "thisTurn",
          },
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
                  filter: "power",
                  comparison: "lte",
                  value: 3000,
                },
              ],
            },
          },
        ],
      },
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
              filters: [
                {
                  filter: "name",
                  value: "Enel",
                },
              ],
            },
            value: 2000,
            duration: "thisBattle",
          },
        ],
      },
    ],
  },
  i18n: op15ElThor075I18n,
};

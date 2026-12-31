import type { CharacterCard } from "@tcg/op-types";
import { eb03CharlotteFlampe032I18n } from "./eb03-032-charlotte-flampe.i18n.ts";

export const eb03CharlotteFlampe032: CharacterCard = {
  id: "EB03-032",
  canonicalId: "EB03-032",
  slug: "charlotte-flampe/eb03-032",
  name: "Charlotte Flampe",
  printings: [
    {
      id: "EB03-032",
      artId: "EB03-032",
      setCode: "EB03",
      collectorNumber: "032",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB03-032_1U6q0Vd.jpg",
    },
    {
      id: "EB03-032_r1",
      artId: "EB03-032_r1",
      setCode: "EB03",
      collectorNumber: "032",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB03-032_r1.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "C",
  setId: "EB03",
  cost: 1,
  power: 2000,
  counter: 1000,
  traits: ["Big Mom Pirates"],
  attribute: "ranged",
  effect:
    "[Your Turn] [On Play] Up to 1 of your [Charlotte Katakuri] cards gains +2000 power during this turn.",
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
                  value: "Charlotte Katakuri",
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
  i18n: eb03CharlotteFlampe032I18n,
};

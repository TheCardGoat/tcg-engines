import type { CharacterCard } from "@tcg/op-types";
import { op05ORobi063I18n } from "./op05-063-o-robi.i18n.ts";

export const op05ORobi063: CharacterCard = {
  id: "OP05-063",
  canonicalId: "OP05-063",
  slug: "o-robi",
  name: "O-Robi",
  printings: [
    {
      id: "OP05-063",
      artId: "OP05-063",
      setCode: "OP05",
      collectorNumber: "063",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-063.jpg",
    },
    {
      id: "OP05-063_r1",
      artId: "OP05-063_r1",
      setCode: "OP05",
      collectorNumber: "063",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-063_r1.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "C",
  setId: "OP05",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Straw Hat Crew"],
  attribute: "strike",
  effect:
    "[On Play] If you have 8 or more DON!! cards on your field, K.O. up to 1 of your opponent's Characters with a cost of 3 or less.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "donFieldCount",
            player: "self",
            comparison: "gte",
            value: 8,
          },
        ],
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
                  filter: "cost",
                  comparison: "lte",
                  value: 3,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: op05ORobi063I18n,
};

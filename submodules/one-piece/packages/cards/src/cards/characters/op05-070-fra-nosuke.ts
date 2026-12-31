import type { CharacterCard } from "@tcg/op-types";
import { op05FraNosuke070I18n } from "./op05-070-fra-nosuke.i18n.ts";

export const op05FraNosuke070: CharacterCard = {
  id: "OP05-070",
  canonicalId: "OP05-070",
  slug: "fra-nosuke",
  name: "Fra-Nosuke",
  printings: [
    {
      id: "OP05-070",
      artId: "OP05-070",
      setCode: "OP05",
      collectorNumber: "070",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-070.jpg",
    },
    {
      id: "OP05-070_r1",
      artId: "OP05-070_r1",
      setCode: "OP05",
      collectorNumber: "070",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-070_r1.png",
    },
    {
      id: "OP05-070_r2",
      artId: "OP05-070_r2",
      setCode: "OP05",
      collectorNumber: "070",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-070_r2.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "UC",
  setId: "OP05",
  cost: 5,
  power: 4000,
  counter: 2000,
  traits: ["Straw Hat Crew"],
  attribute: "strike",
  effect:
    "[DON!! x1] If you have 8 or more DON!! cards on your field, this Character gains [Rush]. (This card can attack on the turn in which it is played.)",
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
          {
            condition: "donFieldCount",
            player: "self",
            comparison: "gte",
            value: 8,
          },
        ],
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            keyword: "rush",
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: op05FraNosuke070I18n,
};

import type { CharacterCard } from "@tcg/op-types";
import { op06VinsmokeSora063I18n } from "./op06-063-vinsmoke-sora.i18n.ts";

export const op06VinsmokeSora063: CharacterCard = {
  id: "OP06-063",
  canonicalId: "OP06-063",
  slug: "vinsmoke-sora/op06-063",
  name: "Vinsmoke Sora",
  printings: [
    {
      id: "OP06-063",
      artId: "OP06-063",
      setCode: "OP06",
      collectorNumber: "063",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-063.jpg",
    },
    {
      id: "OP06-063_r1",
      artId: "OP06-063_r1",
      setCode: "OP06",
      collectorNumber: "063",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-063_r1.jpg",
    },
    {
      id: "OP06-063_r1_gDLU3wS",
      artId: "OP06-063_r1_gDLU3wS",
      setCode: "OP06",
      collectorNumber: "063",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-063.jpg",
    },
    {
      id: "OP06-063_p1",
      artId: "OP06-063_p1",
      setCode: "OP06",
      collectorNumber: "063",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-063_p1.png",
    },
    {
      id: "OP06-063_p2",
      artId: "OP06-063_p2",
      setCode: "OP06",
      collectorNumber: "063",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-063_p2.png",
    },
    {
      id: "OP06-063_p3",
      artId: "OP06-063_p3",
      setCode: "OP06",
      collectorNumber: "063",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-063_p3.png",
    },
    {
      id: "OP06-063_p4",
      artId: "OP06-063_p4",
      setCode: "OP06",
      collectorNumber: "063",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-063_p4.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "UC",
  setId: "OP06",
  cost: 1,
  power: 0,
  counter: 2000,
  traits: ["The Vinsmoke Family", "Kingdom of GERMA"],
  attribute: "wisdom",
  effect:
    "[On Play] You may trash 1 card from your hand: If the number of DON!! cards on your field is equal to or less than the number on your opponent's field, add up to 1 [The Vinsmoke Family] type Character card with 4000 power or less from your trash to your hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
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
                  filter: "trait",
                  value: "The Vinsmoke Family",
                  match: "exact",
                },
                {
                  filter: "cardCategory",
                  value: "character",
                },
                {
                  filter: "power",
                  comparison: "lte",
                  value: 4000,
                },
              ],
            },
            condition: {
              condition: "donFieldComparison",
              selfComparison: "lte",
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op06VinsmokeSora063I18n,
};

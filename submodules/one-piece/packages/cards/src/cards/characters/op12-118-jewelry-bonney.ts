import type { CharacterCard } from "@tcg/op-types";
import { op12JewelryBonney118I18n } from "./op12-118-jewelry-bonney.i18n.ts";

export const op12JewelryBonney118: CharacterCard = {
  id: "OP12-118",
  canonicalId: "OP12-118",
  slug: "jewelry-bonney/op12-118",
  name: "Jewelry Bonney",
  printings: [
    {
      id: "OP12-118",
      artId: "OP12-118",
      setCode: "OP12",
      collectorNumber: "118",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-118_WaSgkqN.jpg",
    },
    {
      id: "OP12-118_p2",
      artId: "OP12-118_p2",
      setCode: "OP12",
      collectorNumber: "118",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-118_p2_Xxs1TDY.jpg",
    },
    {
      id: "OP12-118_p1",
      artId: "OP12-118_p1",
      setCode: "OP12",
      collectorNumber: "118",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-118_p1_2XxNAy0.jpg",
    },
    {
      id: "OP12-118_p3",
      artId: "OP12-118_p3",
      setCode: "OP12",
      collectorNumber: "118",
      rarity: "SEC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-118_p3.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "SEC",
  setId: "OP12",
  cost: 5,
  power: 6000,
  counter: 1000,
  traits: ["Supernovas", "Bonney Pirates"],
  attribute: "special",
  effect:
    "[Blocker]\n[On Play] If you have 8 or more rested cards, draw 2 cards and trash 1 card from your hand. Then, set up to 1 of your DON!! cards as active.",
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "restedCardCount",
            player: "self",
            comparison: "gte",
            value: 8,
          },
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2,
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1,
          },
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["costArea"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
          },
        ],
      },
    ],
  },
  i18n: op12JewelryBonney118I18n,
};

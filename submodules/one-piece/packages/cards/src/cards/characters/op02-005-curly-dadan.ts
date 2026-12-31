import type { CharacterCard } from "@tcg/op-types";
import { op02CurlyDadan005I18n } from "./op02-005-curly-dadan.i18n.ts";

export const op02CurlyDadan005: CharacterCard = {
  id: "OP02-005",
  canonicalId: "OP02-005",
  slug: "curly-dadan/op02-005",
  name: "Curly.Dadan",
  printings: [
    {
      id: "OP02-005",
      artId: "OP02-005",
      setCode: "OP02",
      collectorNumber: "005",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-005.jpg",
    },
    {
      id: "OP02-005_p1",
      artId: "OP02-005_p1",
      setCode: "OP02",
      collectorNumber: "005",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-005_p1.jpg",
      label: "Curly.Dadan (Pirate Foil)",
    },
    {
      id: "OP02-005_r1",
      artId: "OP02-005_r1",
      setCode: "OP02",
      collectorNumber: "005",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-005_r1.jpg",
    },
    {
      id: "OP02-005_p2",
      artId: "OP02-005_p2",
      setCode: "OP02",
      collectorNumber: "005",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-005_p2.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "UC",
  setId: "OP02",
  cost: 2,
  power: 3000,
  counter: 1000,
  traits: ["Mountain Bandits"],
  attribute: "slash",
  effect:
    "[On Play] Look at up to 5 cards from the top of your deck; reveal up to 1 red Character with a cost of 1 and add it to your hand. Then, place the rest at the bottom of your deck in any order.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "search",
            lookCount: 5,
            lookCountUpTo: true,
            source: {
              player: "self",
              zone: "deck",
            },
            revealCount: {
              amount: 1,
              upTo: true,
            },
            revealFilters: [
              {
                filter: "cost",
                comparison: "eq",
                value: 1,
              },
              {
                filter: "color",
                value: "red",
              },
              {
                filter: "cardCategory",
                value: "character",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
      },
    ],
  },
  i18n: op02CurlyDadan005I18n,
};

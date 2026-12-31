import type { CharacterCard } from "@tcg/op-types";
import { op08Wyper110I18n } from "./op08-110-wyper.i18n.ts";

export const op08Wyper110: CharacterCard = {
  id: "OP08-110",
  canonicalId: "OP08-110",
  slug: "wyper/op08-110",
  name: "Wyper",
  printings: [
    {
      id: "OP08-110",
      artId: "OP08-110",
      setCode: "OP08",
      collectorNumber: "110",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP08-110.jpg",
    },
    {
      id: "OP08-110_p1",
      artId: "OP08-110_p1",
      setCode: "OP08",
      collectorNumber: "110",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP08-110_p1.jpg",
    },
    {
      id: "OP08-110_p2",
      artId: "OP08-110_p2",
      setCode: "OP08",
      collectorNumber: "110",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP08-110_p2.png",
    },
    {
      id: "OP08-110_p3",
      artId: "OP08-110_p3",
      setCode: "OP08",
      collectorNumber: "110",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP08-110_p3.png",
    },
    {
      id: "OP08-110_p4",
      artId: "OP08-110_p4",
      setCode: "OP08",
      collectorNumber: "110",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP08-110_p4.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "R",
  setId: "OP08",
  cost: 4,
  power: 5000,
  counter: 2000,
  traits: ["Sky Island", "Shandian Warrior"],
  attribute: "ranged",
  effect:
    "[On Play] Look at 5 cards from the top of your deck; reveal up to 1 [Upper Yard] and add it to your hand. Then, place the rest at the bottom of your deck in any order and play up to 1 [Upper Yard] from your hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "search",
            lookCount: 5,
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
                filter: "name",
                value: "Upper Yard",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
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
                filter: "name",
                value: "Upper Yard",
              },
            ],
          },
        ],
      },
    ],
  },
  i18n: op08Wyper110I18n,
};

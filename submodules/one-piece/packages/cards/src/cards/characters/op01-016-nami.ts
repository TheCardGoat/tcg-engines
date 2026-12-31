import type { CharacterCard } from "@tcg/op-types";
import { op01Nami016I18n } from "./op01-016-nami.i18n.ts";

export const op01Nami016: CharacterCard = {
  id: "OP01-016",
  canonicalId: "OP01-016",
  slug: "nami/op01-016",
  name: "Nami",
  printings: [
    {
      id: "OP01-016",
      artId: "OP01-016",
      setCode: "OP01",
      collectorNumber: "016",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-016.jpg",
    },
    {
      id: "OP01-016_p1",
      artId: "OP01-016_p1",
      setCode: "OP01",
      collectorNumber: "016",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-016_p1.jpg",
    },
    {
      id: "OP01-016_p2",
      artId: "OP01-016_p2",
      setCode: "OP01",
      collectorNumber: "016",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-016_p2.jpg",
    },
    {
      id: "OP01-016_p8",
      artId: "OP01-016_p8",
      setCode: "OP01",
      collectorNumber: "016",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-016_p8.jpg",
    },
    {
      id: "OP01-016_p3",
      artId: "OP01-016_p3",
      setCode: "OP01",
      collectorNumber: "016",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-016_p3.png",
    },
    {
      id: "OP01-016_p4",
      artId: "OP01-016_p4",
      setCode: "OP01",
      collectorNumber: "016",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-016_p4.png",
    },
    {
      id: "OP01-016_p5",
      artId: "OP01-016_p5",
      setCode: "OP01",
      collectorNumber: "016",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-016_p5.png",
    },
    {
      id: "OP01-016_p7",
      artId: "OP01-016_p7",
      setCode: "OP01",
      collectorNumber: "016",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-016_p7.png",
    },
    {
      id: "OP01-016_p9",
      artId: "OP01-016_p9",
      setCode: "OP01",
      collectorNumber: "016",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-016_p9.png",
    },
    {
      id: "OP01-016_p10",
      artId: "OP01-016_p10",
      setCode: "OP01",
      collectorNumber: "016",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-016_p10.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "R",
  setId: "OP01",
  cost: 1,
  power: 2000,
  counter: 1000,
  traits: ["Straw Hat Crew"],
  attribute: "special",

  effect:
    '[On Play] Look at 5 cards from the top of your deck; reveal up to 1 "Straw Hat Crew" type Character card other than [Nami] and add it to your hand. Then, place the rest at the bottom of your deck in any order.  This card has been officially errata\'d.',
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
                filter: "excludeName",
                value: "Nami",
              },
              {
                filter: "trait",
                value: "Straw Hat Crew",
                match: "exact",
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
  i18n: op01Nami016I18n,
};

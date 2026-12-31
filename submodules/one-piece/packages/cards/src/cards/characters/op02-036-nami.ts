import type { CharacterCard } from "@tcg/op-types";
import { op02Nami036I18n } from "./op02-036-nami.i18n.ts";

export const op02Nami036: CharacterCard = {
  id: "OP02-036",
  canonicalId: "OP02-036",
  slug: "nami/op02-036",
  name: "Nami",
  printings: [
    {
      id: "OP02-036",
      artId: "OP02-036",
      setCode: "OP02",
      collectorNumber: "036",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-036.jpg",
    },
    {
      id: "OP02-036_p1",
      artId: "OP02-036_p1",
      setCode: "OP02",
      collectorNumber: "036",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-036_p1.jpg",
    },
    {
      id: "OP02-036_p2",
      artId: "OP02-036_p2",
      setCode: "OP02",
      collectorNumber: "036",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-036_p2.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "SR",
  setId: "OP02",
  cost: 3,
  power: 5000,
  traits: ["FILM", "Straw Hat Crew"],
  attribute: "special",
  effect:
    '[On Play]/[When Attacking] (1) (You may rest the specified number of DON!! cards in your cost area.): Look at 3 cards from the top of your deck; reveal up to 1 "FILM" type card other than [Nami] and add it to your hand. Then, place the rest at the bottom of your deck in any order.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "restDon",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "search",
            lookCount: 3,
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
                value: "FILM",
                match: "exact",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
        optional: true,
      },
      {
        trigger: "whenAttacking",
        costs: [
          {
            cost: "restDon",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "search",
            lookCount: 3,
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
                value: "FILM",
                match: "exact",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op02Nami036I18n,
};

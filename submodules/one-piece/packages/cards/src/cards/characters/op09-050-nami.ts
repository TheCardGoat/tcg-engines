import type { CharacterCard } from "@tcg/op-types";
import { op09Nami050I18n } from "./op09-050-nami.i18n.ts";

export const op09Nami050: CharacterCard = {
  id: "OP09-050",
  canonicalId: "OP09-050",
  slug: "nami/op09-050",
  name: "Nami",
  printings: [
    {
      id: "OP09-050",
      artId: "OP09-050",
      setCode: "OP09",
      collectorNumber: "050",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-050.jpg",
    },
    {
      id: "OP09-050_p1",
      artId: "OP09-050_p1",
      setCode: "OP09",
      collectorNumber: "050",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-050_p1.jpg",
    },
    {
      id: "OP09-050_p2",
      artId: "OP09-050_p2",
      setCode: "OP09",
      collectorNumber: "050",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-050_p2.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "R",
  setId: "OP09",
  cost: 1,
  power: 1000,
  counter: 1000,
  traits: ["East Blue"],
  attribute: "wisdom",
  effect:
    "[When Attacking] Look at 5 cards from the top of your deck; reveal up to 1 blue Event and add it to your hand. Then, place the rest at the bottom of your deck in any order.",
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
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
                filter: "color",
                value: "blue",
              },
              {
                filter: "cardCategory",
                value: "event",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
      },
    ],
  },
  i18n: op09Nami050I18n,
};

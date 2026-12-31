import type { CharacterCard } from "@tcg/op-types";
import { op09Perona034I18n } from "./op09-034-perona.i18n.ts";

export const op09Perona034: CharacterCard = {
  id: "OP09-034",
  canonicalId: "OP09-034",
  slug: "perona/op09-034",
  name: "Perona",
  printings: [
    {
      id: "OP09-034",
      artId: "OP09-034",
      setCode: "OP09",
      collectorNumber: "034",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-034.jpg",
    },
    {
      id: "EB03_OP09-034_p1",
      artId: "EB03_OP09-034_p1",
      setCode: "OP09",
      collectorNumber: "034",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB03_OP09-034_p1.jpg",
    },
    {
      id: "OP09-034_p1",
      artId: "OP09-034_p1",
      setCode: "OP09",
      collectorNumber: "034",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-034_p1.jpg",
    },
    {
      id: "OP09-034_p2",
      artId: "OP09-034_p2",
      setCode: "OP09",
      collectorNumber: "034",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-034_p2.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "R",
  setId: "OP09",
  cost: 1,
  power: 2000,
  counter: 2000,
  traits: ["Muggy Kingdom", "Thriller Bark Pirates"],
  attribute: "special",

  effect:
    "[On Play] Look at 5 cards from the top of your deck; reveal up to 1 [Dracule Mihawk] or {Thriller Bark Pirates} type card and add it to your hand. Then, place the rest at the bottom of your deck in any order and trash 1 card from your hand.",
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
                filter: "anyOf",
                filters: [
                  {
                    filter: "name",
                    value: "Dracule Mihawk",
                  },
                  {
                    filter: "trait",
                    value: "Thriller Bark Pirates",
                    match: "exact",
                  },
                ],
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1,
          },
        ],
      },
    ],
  },
  i18n: op09Perona034I18n,
};

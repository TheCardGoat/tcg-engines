import type { CharacterCard } from "@tcg/op-types";
import { op09TrafalgarLaw069I18n } from "./op09-069-trafalgar-law.i18n.ts";

export const op09TrafalgarLaw069: CharacterCard = {
  id: "OP09-069",
  canonicalId: "OP09-069",
  slug: "trafalgar-law/op09-069",
  name: "Trafalgar Law",
  printings: [
    {
      id: "OP09-069",
      artId: "OP09-069",
      setCode: "OP09",
      collectorNumber: "069",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-069.jpg",
    },
    {
      id: "OP09-069_p1",
      artId: "OP09-069_p1",
      setCode: "OP09",
      collectorNumber: "069",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-069_p1.jpg",
    },
    {
      id: "OP09-069_r1",
      artId: "OP09-069_r1",
      setCode: "OP09",
      collectorNumber: "069",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-069_r1.jpg",
    },
    {
      id: "OP09-069_p2",
      artId: "OP09-069_p2",
      setCode: "OP09",
      collectorNumber: "069",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-069_p2.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "R",
  setId: "OP09",
  cost: 1,
  power: 2000,
  counter: 1000,
  traits: ["Heart Pirates"],
  attribute: "slash",

  effect:
    '[On Play] Look at 4 cards from the top of your deck; reveal up to 1 "Straw Hat Crew" or "Heart Pirates" type card with a cost of 2 or more and add it to your hand. Then, place the rest at the bottom of your deck in any order.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "search",
            lookCount: 4,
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
                comparison: "gte",
                value: 2,
              },
              {
                filter: "anyOf",
                filters: [
                  {
                    filter: "trait",
                    value: "Straw Hat Crew",
                    match: "exact",
                  },
                  {
                    filter: "trait",
                    value: "Heart Pirates",
                    match: "exact",
                  },
                ],
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
      },
    ],
  },
  i18n: op09TrafalgarLaw069I18n,
};

import type { CharacterCard } from "@tcg/op-types";
import { op09Mr3Galdino056I18n } from "./op09-056-mr-3-galdino.i18n.ts";

export const op09Mr3Galdino056: CharacterCard = {
  id: "OP09-056",
  canonicalId: "OP09-056",
  slug: "mr-3-galdino/op09-056",
  name: "Mr.3(Galdino)",
  printings: [
    {
      id: "OP09-056",
      artId: "OP09-056",
      setCode: "OP09",
      collectorNumber: "056",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-056.jpg",
    },
    {
      id: "OP09-056_p1",
      artId: "OP09-056_p1",
      setCode: "OP09",
      collectorNumber: "056",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-056_p1.jpg",
      label: "Mr.3(Galdino) - OP09-056 (Alternate Art)",
    },
    {
      id: "OP09-056_r2",
      artId: "OP09-056_r2",
      setCode: "OP09",
      collectorNumber: "056",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-056_r2.jpg",
    },
    {
      id: "OP09-056_r1",
      artId: "OP09-056_r1",
      setCode: "OP09",
      collectorNumber: "056",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-056_r1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "R",
  setId: "OP09",
  cost: 1,
  power: 2000,
  counter: 1000,
  traits: ["Cross Guild", "Former Baroque Works"],
  attribute: "special",
  effect:
    '[On Play] Look at 4 cards from the top of your deck; reveal up to 1 "Cross Guild" type card or card with a type including "Baroque Works" other than [Mr.3(Galdino)] and add it to your hand. Then, place the rest at the bottom of your deck in any order.',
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
                filter: "excludeName",
                value: "Mr.3(Galdino)",
              },
              {
                filter: "anyOf",
                filters: [
                  {
                    filter: "trait",
                    value: "Cross Guild",
                    match: "exact",
                  },
                  {
                    filter: "trait",
                    value: "Baroque Works",
                    match: "includes",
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
  i18n: op09Mr3Galdino056I18n,
};

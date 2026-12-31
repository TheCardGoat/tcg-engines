import type { CharacterCard } from "@tcg/op-types";
import { op12DonquixoteRosinante108I18n } from "./op12-108-donquixote-rosinante.i18n.ts";

export const op12DonquixoteRosinante108: CharacterCard = {
  id: "OP12-108",
  canonicalId: "OP12-108",
  slug: "donquixote-rosinante/op12-108",
  name: "Donquixote Rosinante",
  printings: [
    {
      id: "OP12-108",
      artId: "OP12-108",
      setCode: "OP12",
      collectorNumber: "108",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-108_dqPSQBp.jpg",
    },
    {
      id: "OP12-108_p1",
      artId: "OP12-108_p1",
      setCode: "OP12",
      collectorNumber: "108",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-108_p1_VghtZgi.jpg",
    },
    {
      id: "OP12-108_p2",
      artId: "OP12-108_p2",
      setCode: "OP12",
      collectorNumber: "108",
      rarity: "TR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-108_p2.jpg",
    },
    {
      id: "OP12-108_p3",
      artId: "OP12-108_p3",
      setCode: "OP12",
      collectorNumber: "108",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-108_p3.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "R",
  setId: "OP12",
  cost: 1,
  power: 2000,
  counter: 1000,
  traits: ["Navy", "Donquixote Pirates"],
  attribute: "special",

  effect:
    "[On Play] Look at 5 cards from the top of your deck; reveal up to 1 [Trafalgar Law] and add it to your hand. Then, place the rest at the bottom of your deck in any order.",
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
                value: "Trafalgar Law",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
      },
    ],
  },
  i18n: op12DonquixoteRosinante108I18n,
};

import type { CharacterCard } from "@tcg/op-types";
import { op10VinsmokeSanji063I18n } from "./op10-063-vinsmoke-sanji.i18n.ts";

export const op10VinsmokeSanji063: CharacterCard = {
  id: "OP10-063",
  canonicalId: "OP10-063",
  slug: "vinsmoke-sanji/op10-063",
  name: "Vinsmoke Sanji",
  printings: [
    {
      id: "OP10-063",
      artId: "OP10-063",
      setCode: "OP10",
      collectorNumber: "063",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-063.jpg",
    },
    {
      id: "OP10-063_p3",
      artId: "OP10-063_p3",
      setCode: "OP10",
      collectorNumber: "063",
      rarity: "TR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-063_p3.jpg",
    },
    {
      id: "OP10-063_p1",
      artId: "OP10-063_p1",
      setCode: "OP10",
      collectorNumber: "063",
      rarity: "TR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-063_p1.png",
    },
    {
      id: "OP10-063_p2",
      artId: "OP10-063_p2",
      setCode: "OP10",
      collectorNumber: "063",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-063_p2.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "R",
  setId: "OP10",
  cost: 1,
  power: 2000,
  counter: 1000,
  traits: ["Kingdom of GERMA", "The Vinsmoke Family"],
  attribute: "strike",
  effect:
    '[On Play] If your Leader\'s type includes "GERMA", look at 5 cards from the top of your deck; reveal up to 1 card with a type including "GERMA" and add it to your hand. Then, place the rest at the bottom of your deck in any order.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "GERMA",
            match: "includes",
          },
        ],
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
                filter: "trait",
                value: "GERMA",
                match: "includes",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
      },
    ],
  },
  i18n: op10VinsmokeSanji063I18n,
};

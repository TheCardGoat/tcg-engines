import type { CharacterCard } from "@tcg/op-types";
import { op10MonkeyDLuffy111I18n } from "./op10-111-monkey-d-luffy.i18n.ts";

export const op10MonkeyDLuffy111: CharacterCard = {
  id: "OP10-111",
  canonicalId: "OP10-111",
  slug: "monkey-d-luffy/op10-111",
  name: "Monkey.D.Luffy",
  printings: [
    {
      id: "OP10-111",
      artId: "OP10-111",
      setCode: "OP10",
      collectorNumber: "111",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-111.jpg",
    },
    {
      id: "OP10-111_p1",
      artId: "OP10-111_p1",
      setCode: "OP10",
      collectorNumber: "111",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-111_p1.jpg",
    },
    {
      id: "OP10-111_r1",
      artId: "OP10-111_r1",
      setCode: "OP10",
      collectorNumber: "111",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-111_r1.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "R",
  setId: "OP10",
  cost: 1,
  power: 2000,
  counter: 1000,
  traits: ["Supernovas", "Straw Hat Crew"],
  attribute: "strike",
  effect:
    '[On Play] Look at 5 cards from the top of your deck; reveal up to 1 "Supernovas" type card other than [Monkey.D.Luffy] and add it to your hand. Then, place the rest at the bottom of your deck in any order.',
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
                value: "Monkey.D.Luffy",
              },
              {
                filter: "trait",
                value: "Supernovas",
                match: "exact",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
      },
    ],
  },
  i18n: op10MonkeyDLuffy111I18n,
};

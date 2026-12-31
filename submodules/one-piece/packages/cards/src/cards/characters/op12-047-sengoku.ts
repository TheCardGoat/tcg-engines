import type { CharacterCard } from "@tcg/op-types";
import { op12Sengoku047I18n } from "./op12-047-sengoku.i18n.ts";

export const op12Sengoku047: CharacterCard = {
  id: "OP12-047",
  canonicalId: "OP12-047",
  slug: "sengoku/op12-047",
  name: "Sengoku",
  printings: [
    {
      id: "OP12-047",
      artId: "OP12-047",
      setCode: "OP12",
      collectorNumber: "047",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-047_w4gHtKY.jpg",
    },
    {
      id: "OP12-047_r1",
      artId: "OP12-047_r1",
      setCode: "OP12",
      collectorNumber: "047",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-047_r1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "R",
  setId: "OP12",
  cost: 3,
  power: 3000,
  counter: 1000,
  traits: ["Navy"],
  attribute: "wisdom",
  effect:
    '[On Play] You may trash 1 card from your hand: Look at 5 cards from the top of your deck; reveal up to 2 "Navy" type cards other than [Sengoku] and add them to your hand. Then, place the rest at the bottom of your deck in any order.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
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
              amount: 2,
              upTo: true,
            },
            revealFilters: [
              {
                filter: "excludeName",
                value: "Sengoku",
              },
              {
                filter: "trait",
                value: "Navy",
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
  i18n: op12Sengoku047I18n,
};

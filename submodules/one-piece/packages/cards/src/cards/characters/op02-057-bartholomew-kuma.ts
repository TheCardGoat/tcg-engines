import type { CharacterCard } from "@tcg/op-types";
import { op02BartholomewKuma057I18n } from "./op02-057-bartholomew-kuma.i18n.ts";

export const op02BartholomewKuma057: CharacterCard = {
  id: "OP02-057",
  canonicalId: "OP02-057",
  slug: "bartholomew-kuma/op02-057",
  name: "Bartholomew Kuma",
  printings: [
    {
      id: "OP02-057",
      artId: "OP02-057",
      setCode: "OP02",
      collectorNumber: "057",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-057.jpg",
    },
    {
      id: "OP02-057_r1",
      artId: "OP02-057_r1",
      setCode: "OP02",
      collectorNumber: "057",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-057_r1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "UC",
  setId: "OP02",
  cost: 3,
  power: 3000,
  counter: 1000,
  traits: ["The Seven Warlords of the Sea", "Revolutionary Army"],
  attribute: "strike",
  effect:
    "[On Play] Look at 2 cards from the top of your deck; reveal up to 1 [The Seven Warlords of the Sea] type card and add it to your hand. Then, place the rest at the top or bottom of the deck in any order.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "search",
            lookCount: 2,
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
                value: "The Seven Warlords of the Sea",
                match: "exact",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "any",
          },
        ],
      },
    ],
  },
  i18n: op02BartholomewKuma057I18n,
};

import type { CharacterCard } from "@tcg/op-types";
import { op14eb04MissValentineMikitaDashPack087I18n } from "./op14-087-miss-valentine-mikita.i18n.ts";

export const op14eb04MissValentineMikitaDashPack087: CharacterCard = {
  id: "OP14-087",
  canonicalId: "OP14-087",
  slug: "miss-valentine-mikita/op14-087",
  name: "Miss.Valentine(Mikita)",
  printings: [
    {
      id: "OP14-087",
      artId: "OP14-087",
      setCode: "OP14",
      collectorNumber: "087",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP14-087_QoyU8ew.jpg",
      label: "Miss.Valentine(Mikita) (Dash Pack)",
    },
    {
      id: "OP14-087_p1",
      artId: "OP14-087_p1",
      setCode: "OP14",
      collectorNumber: "087",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP14-087_p1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "R",
  setId: "OP14",
  cost: 1,
  power: 2000,
  counter: 1000,
  traits: ["Baroque Works"],
  attribute: "strike",
  effect:
    '[On Play] If your Leader\'s type includes "Baroque Works", look at 4 cards from the top of your deck; reveal up to 1 card with a type including "Baroque Works" other than [Miss.Valentine(Mikita)] and add it to your hand. Then, trash the rest.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Baroque Works",
            match: "includes",
          },
        ],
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
                value: "Miss.Valentine(Mikita)",
              },
              {
                filter: "trait",
                value: "Baroque Works",
                match: "includes",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "trash",
          },
        ],
      },
    ],
  },
  i18n: op14eb04MissValentineMikitaDashPack087I18n,
};

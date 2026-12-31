import type { CharacterCard } from "@tcg/op-types";
import { op09Alvida043I18n } from "./op09-043-alvida.i18n.ts";

export const op09Alvida043: CharacterCard = {
  id: "OP09-043",
  canonicalId: "OP09-043",
  slug: "alvida/op09-043",
  name: "Alvida",
  printings: [
    {
      id: "OP09-043",
      artId: "OP09-043",
      setCode: "OP09",
      collectorNumber: "043",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-043.jpg",
    },
    {
      id: "OP09-043_p1",
      artId: "OP09-043_p1",
      setCode: "OP09",
      collectorNumber: "043",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-043_p1.png",
    },
    {
      id: "OP09-043_p2",
      artId: "OP09-043_p2",
      setCode: "OP09",
      collectorNumber: "043",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-043_p2.png",
    },
    {
      id: "OP09-043_p3",
      artId: "OP09-043_p3",
      setCode: "OP09",
      collectorNumber: "043",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-043_p3.png",
    },
    {
      id: "OP09-043_r1",
      artId: "OP09-043_r1",
      setCode: "OP09",
      collectorNumber: "043",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-043_r1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "UC",
  setId: "OP09",
  cost: 5,
  power: 6000,
  counter: 1000,
  traits: ["Cross Guild"],
  attribute: "strike",
  effect:
    '[On K.O.] If your Leader has the "Cross Guild" type, play up to 1 Character card with a cost of 5 or less other than [Alvida] from your hand.',
  effects: {
    effects: [
      {
        trigger: "onKo",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Cross Guild",
            match: "exact",
          },
        ],
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand",
            },
            count: {
              amount: 1,
              upTo: true,
            },
            filters: [
              {
                filter: "excludeName",
                value: "Alvida",
              },
              {
                filter: "cost",
                comparison: "lte",
                value: 5,
              },
              {
                filter: "cardCategory",
                value: "character",
              },
            ],
          },
        ],
      },
    ],
  },
  i18n: op09Alvida043I18n,
};

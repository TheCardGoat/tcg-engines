import type { CharacterCard } from "@tcg/op-types";
import { op13SaintMjosgard092I18n } from "./op13-092-saint-mjosgard.i18n.ts";

export const op13SaintMjosgard092: CharacterCard = {
  id: "OP13-092",
  canonicalId: "OP13-092",
  slug: "saint-mjosgard/op13-092",
  name: "Saint Mjosgard",
  printings: [
    {
      id: "OP13-092",
      artId: "OP13-092",
      setCode: "OP13",
      collectorNumber: "092",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-092_NBO2Ijh.jpg",
    },
    {
      id: "OP13-092_p1",
      artId: "OP13-092_p1",
      setCode: "OP13",
      collectorNumber: "092",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP13-092_p1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "C",
  setId: "OP13",
  cost: 2,
  power: 0,
  counter: 2000,
  traits: ["Celestial Dragons"],
  attribute: "wisdom",
  effect:
    '[On Play] If you have 3 or less Life cards, play up to 1 "Mary Geoise" type Stage card with a cost of 1 from your trash.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "lifeCount",
            player: "self",
            comparison: "lte",
            value: 3,
          },
        ],
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "trash",
            },
            count: {
              amount: 1,
              upTo: true,
            },
            filters: [
              {
                filter: "cost",
                comparison: "eq",
                value: 1,
              },
              {
                filter: "trait",
                value: "Mary Geoise",
                match: "exact",
              },
              {
                filter: "cardCategory",
                value: "stage",
              },
            ],
          },
        ],
      },
    ],
  },
  i18n: op13SaintMjosgard092I18n,
};

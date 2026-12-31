import type { CharacterCard } from "@tcg/op-types";
import { op12VinsmokeSora062I18n } from "./op12-062-vinsmoke-sora.i18n.ts";

export const op12VinsmokeSora062: CharacterCard = {
  id: "OP12-062",
  canonicalId: "OP12-062",
  slug: "vinsmoke-sora/op12-062",
  name: "Vinsmoke Sora",
  printings: [
    {
      id: "OP12-062",
      artId: "OP12-062",
      setCode: "OP12",
      collectorNumber: "062",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-062_Od3rO5R.jpg",
    },
    {
      id: "OP12-062_p1",
      artId: "OP12-062_p1",
      setCode: "OP12",
      collectorNumber: "062",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-062_p1.png",
    },
    {
      id: "OP12-062_p2",
      artId: "OP12-062_p2",
      setCode: "OP12",
      collectorNumber: "062",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-062_p2.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "R",
  setId: "OP12",
  cost: 1,
  power: 0,
  counter: 2000,
  traits: ["Kingdom of GERMA", "The Vinsmoke Family"],
  attribute: "wisdom",
  effect:
    "[On Play] If your Leader is [Sanji] and the number of DON!! cards on your field is equal to or less than the number on your opponent's field, add up to 1 DON!! card from your DON!! deck and rest it. Then, draw 1 card.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "compound",
            operator: "and",
            conditions: [
              {
                condition: "leaderName",
                name: "Sanji",
              },
              {
                condition: "donFieldComparison",
                selfComparison: "lte",
              },
            ],
          },
        ],
        actions: [
          {
            action: "addDon",
            count: {
              amount: 1,
              upTo: true,
            },
            state: "rested",
          },
          {
            action: "draw",
            player: "self",
            amount: 1,
          },
        ],
      },
    ],
  },
  i18n: op12VinsmokeSora062I18n,
};

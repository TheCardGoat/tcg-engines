import type { CharacterCard } from "@tcg/op-types";
import { op09Sanji065I18n } from "./op09-065-sanji.i18n.ts";

export const op09Sanji065: CharacterCard = {
  id: "OP09-065",
  canonicalId: "OP09-065",
  slug: "sanji/op09-065",
  name: "Sanji",
  printings: [
    {
      id: "OP09-065",
      artId: "OP09-065",
      setCode: "OP09",
      collectorNumber: "065",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-065.jpg",
    },
    {
      id: "OP09-065_p1",
      artId: "OP09-065_p1",
      setCode: "OP09",
      collectorNumber: "065",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-065_p1.jpg",
    },
    {
      id: "OP09-065_r1",
      artId: "OP09-065_r1",
      setCode: "OP09",
      collectorNumber: "065",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-065_r1.jpg",
    },
    {
      id: "OP09-065_p2",
      artId: "OP09-065_p2",
      setCode: "OP09",
      collectorNumber: "065",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-065_p2.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "SR",
  setId: "OP09",
  cost: 7,
  power: 7000,
  counter: 1000,
  traits: ["Straw Hat Crew"],
  attribute: "strike",

  effect:
    "[On Play] You may return 1 or more DON!! cards from your field to your DON!! deck: This Character gains [Rush] during this turn. Then, rest up to 1 of your opponent's Characters with a cost of 6 or less.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "returnDon",
            minimumAmount: 1,
          },
        ],
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            keyword: "rush",
            duration: "thisTurn",
          },
          {
            action: "rest",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 6,
                },
              ],
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op09Sanji065I18n,
};

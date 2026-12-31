import type { CharacterCard } from "@tcg/op-types";
import { op10EdwardNewgateSp002I18n } from "./st15-002-edward-newgate-sp.i18n.ts";

export const op10EdwardNewgateSp002: CharacterCard = {
  id: "ST15-002",
  canonicalId: "ST15-002",
  slug: "edward-newgate-sp/st15-002",
  name: "Edward.Newgate",
  printings: [
    {
      id: "ST15-002",
      artId: "ST15-002",
      setCode: "ST15",
      collectorNumber: "002",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST15-002_p1.jpg",
      label: "Edward.Newgate (SP)",
    },
    {
      id: "ST15-002_p2",
      artId: "ST15-002_p2",
      setCode: "ST15",
      collectorNumber: "002",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST15-002_p2.jpg",
      label: "Edward.Newgate - ST15-002 (Alternate Art)",
    },
    {
      id: "ST15-002_r1",
      artId: "ST15-002_r1",
      setCode: "ST15",
      collectorNumber: "002",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST15-002_r1.jpg",
    },
    {
      id: "ST15-002_p1",
      artId: "ST15-002_p1",
      setCode: "ST15",
      collectorNumber: "002",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST15-002_p1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "SR",
  setId: "ST15",
  cost: 7,
  power: 8000,
  traits: ["The Four Emperors", "Whitebeard Pirates"],
  attribute: "special",
  effect:
    "[On Play] Give up to 1 rested DON!! card to your Leader or 1 of your Characters.\n[Activate: Main] You may rest this Character: K.O. up to 1 of your opponent's Characters with 5000 power or less.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
              },
            },
            count: {
              amount: 1,
              upTo: true,
            },
            donState: "rested",
          },
        ],
      },
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "restThisCard",
          },
        ],
        actions: [
          {
            action: "ko",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "power",
                  comparison: "lte",
                  value: 5000,
                },
              ],
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op10EdwardNewgateSp002I18n,
};

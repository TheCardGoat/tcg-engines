import type { CharacterCard } from "@tcg/op-types";
import { op05EmporioIvankov004I18n } from "./op05-004-emporio-ivankov.i18n.ts";

export const op05EmporioIvankov004: CharacterCard = {
  id: "OP05-004",
  canonicalId: "OP05-004",
  slug: "emporio-ivankov/op05-004",
  name: "Emporio.Ivankov",
  printings: [
    {
      id: "OP05-004",
      artId: "OP05-004",
      setCode: "OP05",
      collectorNumber: "004",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-004.jpg",
    },
    {
      id: "OP05-004_p1",
      artId: "OP05-004_p1",
      setCode: "OP05",
      collectorNumber: "004",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-004_p1.jpg",
    },
    {
      id: "OP05-004_r1",
      artId: "OP05-004_r1",
      setCode: "OP05",
      collectorNumber: "004",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-004_r1.jpg",
      label: "Emporio.Ivankov (Reprint)",
    },
    {
      id: "OP05-004_p2",
      artId: "OP05-004_p2",
      setCode: "OP05",
      collectorNumber: "004",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-004_p2.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "UC",
  setId: "OP05",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Revolutionary Army"],
  attribute: "special",
  effect:
    "[Activate:Main][Once Per Turn] If this Character has 7000 power or more, play up to 1 [Revolutionary Army] type Character card with 5000 power or less other than [Emporio.Ivankov] from your hand.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        conditions: [
          {
            condition: "cardState",
            target: "this",
            property: "power",
            comparison: "gte",
            value: 7000,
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
                value: "Emporio.Ivankov",
              },
              {
                filter: "power",
                comparison: "lte",
                value: 5000,
              },
              {
                filter: "trait",
                value: "Revolutionary Army",
                match: "exact",
              },
              {
                filter: "cardCategory",
                value: "character",
              },
            ],
          },
        ],
        oncePerTurn: true,
      },
    ],
  },
  i18n: op05EmporioIvankov004I18n,
};

import type { CharacterCard } from "@tcg/op-types";
import { op12MonkeyDGarp056I18n } from "./op12-056-monkey-d-garp.i18n.ts";

export const op12MonkeyDGarp056: CharacterCard = {
  id: "OP12-056",
  canonicalId: "OP12-056",
  slug: "monkey-d-garp/op12-056",
  name: "Monkey.D.Garp",
  printings: [
    {
      id: "OP12-056",
      artId: "OP12-056",
      setCode: "OP12",
      collectorNumber: "056",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-056_yirvGhA.jpg",
    },
    {
      id: "OP12-056_p1",
      artId: "OP12-056_p1",
      setCode: "OP12",
      collectorNumber: "056",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-056_p1_Mtb3fJc.jpg",
    },
    {
      id: "OP12-056_p2",
      artId: "OP12-056_p2",
      setCode: "OP12",
      collectorNumber: "056",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-056_p2.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "SR",
  setId: "OP12",
  cost: 8,
  power: 8000,
  traits: ["Navy"],
  attribute: "strike",
  effect:
    '[On Play] You may trash 1 card from your hand: Play up to 1 blue "Navy" type Character card with 8000 power or less other than [Monkey.D.Garp] from your hand.',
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
                value: "Monkey.D.Garp",
              },
              {
                filter: "power",
                comparison: "lte",
                value: 8000,
              },
              {
                filter: "color",
                value: "blue",
              },
              {
                filter: "trait",
                value: "Navy",
                match: "exact",
              },
              {
                filter: "cardCategory",
                value: "character",
              },
            ],
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op12MonkeyDGarp056I18n,
};

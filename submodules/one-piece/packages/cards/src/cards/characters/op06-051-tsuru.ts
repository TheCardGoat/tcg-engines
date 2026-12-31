import type { CharacterCard } from "@tcg/op-types";
import { op06Tsuru051I18n } from "./op06-051-tsuru.i18n.ts";

export const op06Tsuru051: CharacterCard = {
  id: "OP06-051",
  canonicalId: "OP06-051",
  slug: "tsuru/op06-051",
  name: "Tsuru",
  printings: [
    {
      id: "OP06-051",
      artId: "OP06-051",
      setCode: "OP06",
      collectorNumber: "051",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-051.jpg",
    },
    {
      id: "OP06-051_p1",
      artId: "OP06-051_p1",
      setCode: "OP06",
      collectorNumber: "051",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-051_p1.png",
    },
    {
      id: "OP06-051_p2",
      artId: "OP06-051_p2",
      setCode: "OP06",
      collectorNumber: "051",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-051_p2.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "R",
  setId: "OP06",
  cost: 5,
  power: 4000,
  counter: 2000,
  traits: ["Navy"],
  attribute: "special",
  effect:
    "[On Play] You may trash 2 cards from your hand: Your opponent returns 1 of their Characters to the owner's hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "trashFromHand",
            amount: 2,
          },
        ],
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
              },
              chosenBy: "opponent",
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op06Tsuru051I18n,
};

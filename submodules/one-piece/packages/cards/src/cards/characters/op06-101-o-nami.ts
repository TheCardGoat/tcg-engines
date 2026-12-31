import type { CharacterCard } from "@tcg/op-types";
import { op06ONami101I18n } from "./op06-101-o-nami.i18n.ts";

export const op06ONami101: CharacterCard = {
  id: "OP06-101",
  canonicalId: "OP06-101",
  slug: "o-nami/op06-101",
  name: "O-Nami",
  printings: [
    {
      id: "OP06-101",
      artId: "OP06-101",
      setCode: "OP06",
      collectorNumber: "101",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-101.jpg",
    },
    {
      id: "OP06-101_p1",
      artId: "OP06-101_p1",
      setCode: "OP06",
      collectorNumber: "101",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-101_p1.jpg",
    },
    {
      id: "OP06-101_p2",
      artId: "OP06-101_p2",
      setCode: "OP06",
      collectorNumber: "101",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-101_p2.jpg",
    },
    {
      id: "OP06-101_p3",
      artId: "OP06-101_p3",
      setCode: "OP06",
      collectorNumber: "101",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-101_p3.png",
    },
    {
      id: "OP06-101_p4",
      artId: "OP06-101_p4",
      setCode: "OP06",
      collectorNumber: "101",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-101_p4.png",
    },
    {
      id: "OP06-101_p5",
      artId: "OP06-101_p5",
      setCode: "OP06",
      collectorNumber: "101",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-101_p5.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "R",
  setId: "OP06",
  cost: 2,
  power: 3000,
  counter: 1000,
  trigger: "K.O. up to 1 of your opponent's Characters with a cost of 5 or less.",
  traits: ["Straw Hat Crew"],
  attribute: "special",

  effect:
    "[On Play] Up to 1 of your Leader or Character cards gains [Banish] during this turn.\n(When this card deals damage, the target card is trashed without activating its Trigger.)",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            keyword: "banish",
            duration: "thisTurn",
          },
        ],
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "ko",
            target: {
              player: "opponent",
              zones: ["character"],
              count: { amount: 1, upTo: true },
              filters: [{ filter: "cost", comparison: "lte", value: 5 }],
            },
          },
        ],
      },
    ],
  },
  i18n: op06ONami101I18n,
};

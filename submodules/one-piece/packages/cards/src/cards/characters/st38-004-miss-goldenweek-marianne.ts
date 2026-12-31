import type { CharacterCard } from "@tcg/op-types";
import { st38MissGoldenweekMarianne004I18n } from "./st38-004-miss-goldenweek-marianne.i18n.ts";

export const st38MissGoldenweekMarianne004: CharacterCard = {
  id: "ST38-004",
  canonicalId: "ST38-004",
  slug: "miss-goldenweek-marianne/st38-004",
  name: "Miss.Goldenweek(Marianne)",
  printings: [
    {
      id: "ST38-004",
      artId: "ST38-004",
      setCode: "ST38",
      collectorNumber: "004",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-004.png",
    },
    {
      id: "ST38-004_p1",
      artId: "ST38-004_p1",
      setCode: "ST38",
      collectorNumber: "004",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-004_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST38",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Baroque Works"],
  attribute: "wisdom",
  effect:
    "[On Play]/[On K.O.] Return up to 1 Character with a cost of 2 or less to the owner's hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "any",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 2,
                },
              ],
            },
          },
        ],
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "any",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 2,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: st38MissGoldenweekMarianne004I18n,
};

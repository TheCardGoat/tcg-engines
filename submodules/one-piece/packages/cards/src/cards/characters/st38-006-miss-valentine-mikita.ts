import type { CharacterCard } from "@tcg/op-types";
import { st38MissValentineMikita006I18n } from "./st38-006-miss-valentine-mikita.i18n.ts";

export const st38MissValentineMikita006: CharacterCard = {
  id: "ST38-006",
  canonicalId: "ST38-006",
  slug: "miss-valentine-mikita/st38-006",
  name: "Miss.Valentine(Mikita)",
  printings: [
    {
      id: "ST38-006",
      artId: "ST38-006",
      setCode: "ST38",
      collectorNumber: "006",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-006.png",
    },
    {
      id: "ST38-006_p1",
      artId: "ST38-006_p1",
      setCode: "ST38",
      collectorNumber: "006",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-006_p1.png",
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
  attribute: "strike",
  effect: '[On K.O.] If your Leader\'s type includes "Baroque Works", draw 2 cards.',
  effects: {
    effects: [
      {
        trigger: "onKo",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Baroque Works",
            match: "includes",
          },
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2,
          },
        ],
      },
    ],
  },
  i18n: st38MissValentineMikita006I18n,
};

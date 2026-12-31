import type { CharacterCard } from "@tcg/op-types";
import { st38MissMerryChristmasDrophy007I18n } from "./st38-007-miss-merrychristmas-drophy.i18n.ts";

export const st38MissMerryChristmasDrophy007: CharacterCard = {
  id: "ST38-007",
  canonicalId: "ST38-007",
  slug: "miss-merrychristmas-drophy/st38-007",
  name: "Miss.MerryChristmas(Drophy)",
  printings: [
    {
      id: "ST38-007",
      artId: "ST38-007",
      setCode: "ST38",
      collectorNumber: "007",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-007.png",
    },
    {
      id: "ST38-007_p1",
      artId: "ST38-007_p1",
      setCode: "ST38",
      collectorNumber: "007",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-007_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST38",
  cost: 3,
  power: 2000,
  counter: 1000,
  traits: ["Baroque Works"],
  attribute: "slash",
  effect:
    "[Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.)\n[On K.O.] If you have 4 or less cards in your hand, draw 1 card.",
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "onKo",
        conditions: [
          {
            condition: "handCount",
            player: "self",
            comparison: "lte",
            value: 4,
          },
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1,
          },
        ],
      },
    ],
  },
  i18n: st38MissMerryChristmasDrophy007I18n,
};

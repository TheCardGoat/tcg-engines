import type { CharacterCard } from "@tcg/op-types";
import { st37Usopp002I18n } from "./st37-002-usopp.i18n.ts";

export const st37Usopp002: CharacterCard = {
  id: "ST37-002",
  canonicalId: "ST37-002",
  slug: "usopp/st37-002",
  name: "Usopp",
  printings: [
    {
      id: "ST37-002",
      artId: "ST37-002",
      setCode: "ST37",
      collectorNumber: "002",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-002.png",
    },
    {
      id: "ST37-002_p1",
      artId: "ST37-002_p1",
      setCode: "ST37",
      collectorNumber: "002",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-002_p1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "C",
  setId: "ST37",
  cost: 2,
  power: 1000,
  counter: 1000,
  traits: ["Alabasta", "Straw Hat Crew"],
  attribute: "ranged",
  effect:
    "[Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.)\n[On K.O.] K.O. up to 1 of your opponent's Characters with 2000 power or less.",
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "onKo",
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
                  value: 2000,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: st37Usopp002I18n,
};

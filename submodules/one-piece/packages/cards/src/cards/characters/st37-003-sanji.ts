import type { CharacterCard } from "@tcg/op-types";
import { st37Sanji003I18n } from "./st37-003-sanji.i18n.ts";

export const st37Sanji003: CharacterCard = {
  id: "ST37-003",
  canonicalId: "ST37-003",
  slug: "sanji/st37-003",
  name: "Sanji",
  printings: [
    {
      id: "ST37-003",
      artId: "ST37-003",
      setCode: "ST37",
      collectorNumber: "003",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-003.png",
    },
    {
      id: "ST37-003_p1",
      artId: "ST37-003_p1",
      setCode: "ST37",
      collectorNumber: "003",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-003_p1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "C",
  setId: "ST37",
  cost: 2,
  power: 3000,
  counter: 2000,
  traits: ["Alabasta", "Straw Hat Crew"],
  attribute: "strike",
  effect:
    "[On Play] If your Leader has the {Alabasta} type, K.O. up to 1 of your opponent's Characters with 4000 base power or less.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Alabasta",
            match: "exact",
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
                  filter: "basePower",
                  comparison: "lte",
                  value: 4000,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: st37Sanji003I18n,
};

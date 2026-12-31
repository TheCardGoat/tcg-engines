import type { CharacterCard } from "@tcg/op-types";
import { st37Nami005I18n } from "./st37-005-nami.i18n.ts";

export const st37Nami005: CharacterCard = {
  id: "ST37-005",
  canonicalId: "ST37-005",
  slug: "nami/st37-005",
  name: "Nami",
  printings: [
    {
      id: "ST37-005",
      artId: "ST37-005",
      setCode: "ST37",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-005.png",
    },
    {
      id: "ST37-005_p1",
      artId: "ST37-005_p1",
      setCode: "ST37",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-005_p1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "C",
  setId: "ST37",
  cost: 1,
  power: 1000,
  counter: 2000,
  traits: ["Alabasta", "Straw Hat Crew"],
  attribute: "wisdom",
  effect:
    "[Activate: Main] You may trash this Character: If your Leader has the {Alabasta} type, give up to 1 of your opponent's Characters −2000 power during this turn.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "trashThisCard",
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: -2000,
            duration: "thisTurn",
            condition: {
              condition: "leaderTrait",
              trait: "Alabasta",
              match: "exact",
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: st37Nami005I18n,
};

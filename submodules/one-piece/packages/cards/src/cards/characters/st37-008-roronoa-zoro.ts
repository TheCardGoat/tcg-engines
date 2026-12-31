import type { CharacterCard } from "@tcg/op-types";
import { st37RoronoaZoro008I18n } from "./st37-008-roronoa-zoro.i18n.ts";

export const st37RoronoaZoro008: CharacterCard = {
  id: "ST37-008",
  canonicalId: "ST37-008",
  slug: "roronoa-zoro/st37-008",
  name: "Roronoa Zoro",
  printings: [
    {
      id: "ST37-008",
      artId: "ST37-008",
      setCode: "ST37",
      collectorNumber: "008",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-008.png",
    },
    {
      id: "ST37-008_p1",
      artId: "ST37-008_p1",
      setCode: "ST37",
      collectorNumber: "008",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-008_p1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "C",
  setId: "ST37",
  cost: 2,
  power: 4000,
  traits: ["Alabasta", "Straw Hat Crew"],
  attribute: "slash",
  effect: "[DON!! x1] This Character gains +1000 power.",
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            value: 1000,
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: st37RoronoaZoro008I18n,
};

import type { EventCard } from "@tcg/op-types";
import { st37YouStillDonTGetIt016I18n } from "./st37-016-you-still-don-t-get-it.i18n.ts";

export const st37YouStillDonTGetIt016: EventCard = {
  id: "ST37-016",
  canonicalId: "ST37-016",
  slug: "you-still-don-t-get-it/st37-016",
  name: "You Still Don't Get It!!",
  printings: [
    {
      id: "ST37-016",
      artId: "ST37-016",
      setCode: "ST37",
      collectorNumber: "016",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-016.png",
    },
    {
      id: "ST37-016_p1",
      artId: "ST37-016_p1",
      setCode: "ST37",
      collectorNumber: "016",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-016_p1.png",
    },
  ],
  cardType: "event",
  color: ["red"],
  rarity: "C",
  setId: "ST37",
  cost: 1,
  traits: ["Alabasta", "Straw Hat Crew"],
  effect:
    "[Main] If your Leader has the {Alabasta} type, K.O. up to 1 of your opponent's Characters with 3000 base power or less.\n[Counter] Your Leader gains +3000 power during this battle.",
  effects: {
    effects: [
      {
        trigger: "main",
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
                  value: 3000,
                },
              ],
            },
          },
        ],
      },
      {
        trigger: "counter",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader"],
              count: {
                amount: 1,
              },
            },
            value: 3000,
            duration: "thisBattle",
          },
        ],
      },
    ],
  },
  i18n: st37YouStillDonTGetIt016I18n,
};

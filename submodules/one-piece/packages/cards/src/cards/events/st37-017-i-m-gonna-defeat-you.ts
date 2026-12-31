import type { EventCard } from "@tcg/op-types";
import { st37IMGonnaDefeatYou017I18n } from "./st37-017-i-m-gonna-defeat-you.i18n.ts";

export const st37IMGonnaDefeatYou017: EventCard = {
  id: "ST37-017",
  canonicalId: "ST37-017",
  slug: "i-m-gonna-defeat-you/st37-017",
  name: "I'm Gonna Defeat You!!!",
  printings: [
    {
      id: "ST37-017",
      artId: "ST37-017",
      setCode: "ST37",
      collectorNumber: "017",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-017.png",
    },
    {
      id: "ST37-017_p1",
      artId: "ST37-017_p1",
      setCode: "ST37",
      collectorNumber: "017",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-017_p1.png",
    },
  ],
  cardType: "event",
  color: ["red"],
  rarity: "C",
  setId: "ST37",
  cost: 6,
  trigger:
    "Give up to 1 of your opponent's Leader or Character cards −3000 power during this turn.",
  traits: ["Alabasta", "Straw Hat Crew"],
  effect:
    "[Main] If you only have {Alabasta} type Characters, trash up to 1 of your opponent's Characters with 10000 base power or less.",
  effects: {
    effects: [
      {
        trigger: "main",
        conditions: [
          {
            condition: "compound",
            operator: "and",
            conditions: [
              {
                condition: "zoneCount",
                player: "self",
                zone: "character",
                comparison: "gte",
                value: 1,
              },
              {
                condition: "zoneCount",
                player: "self",
                zone: "character",
                comparison: "eq",
                value: 0,
                filters: [
                  {
                    filter: "trait",
                    value: "Alabasta",
                    match: "exact",
                    negate: true,
                  },
                ],
              },
            ],
          },
        ],
        actions: [
          {
            action: "trashFromField",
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
                  value: 10000,
                },
              ],
            },
          },
        ],
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "opponent",
              zones: ["leader", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: -3000,
            duration: "thisTurn",
          },
        ],
      },
    ],
  },
  i18n: st37IMGonnaDefeatYou017I18n,
};

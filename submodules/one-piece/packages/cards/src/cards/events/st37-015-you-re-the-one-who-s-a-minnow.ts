import type { EventCard } from "@tcg/op-types";
import { st37YouReTheOneWhoSAMinnow015I18n } from "./st37-015-you-re-the-one-who-s-a-minnow.i18n.ts";

export const st37YouReTheOneWhoSAMinnow015: EventCard = {
  id: "ST37-015",
  canonicalId: "ST37-015",
  slug: "you-re-the-one-who-s-a-minnow/st37-015",
  name: "You're the One Who's a Minnow!!!",
  printings: [
    {
      id: "ST37-015",
      artId: "ST37-015",
      setCode: "ST37",
      collectorNumber: "015",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-015.png",
    },
    {
      id: "ST37-015_p1",
      artId: "ST37-015_p1",
      setCode: "ST37",
      collectorNumber: "015",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-015_p1.png",
    },
  ],
  cardType: "event",
  color: ["red"],
  rarity: "C",
  setId: "ST37",
  cost: 1,
  trigger: "Trash up to 1 of your opponent's Characters with 5000 power or less.",
  traits: ["Alabasta", "Straw Hat Crew"],
  effect:
    "[Counter] If you only have {Alabasta} type Characters, up to 1 of your Leader or Character cards gains +4000 power during this battle.",
  effects: {
    effects: [
      {
        trigger: "counter",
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
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: 4000,
            duration: "thisBattle",
          },
        ],
      },
      {
        trigger: "trigger",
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
                  filter: "power",
                  comparison: "lte",
                  value: 5000,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: st37YouReTheOneWhoSAMinnow015I18n,
};

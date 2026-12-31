import type { CharacterCard } from "@tcg/op-types";
import { op09NicoRobin033I18n } from "./op09-033-nico-robin.i18n.ts";

export const op09NicoRobin033: CharacterCard = {
  id: "OP09-033",
  canonicalId: "OP09-033",
  slug: "nico-robin/op09-033",
  name: "Nico Robin",
  printings: [
    {
      id: "OP09-033",
      artId: "OP09-033",
      setCode: "OP09",
      collectorNumber: "033",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-033.jpg",
    },
    {
      id: "OP09-033_p1",
      artId: "OP09-033_p1",
      setCode: "OP09",
      collectorNumber: "033",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-033_p1.jpg",
    },
    {
      id: "OP09-033_r1",
      artId: "OP09-033_r1",
      setCode: "OP09",
      collectorNumber: "033",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-033_r1.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "C",
  setId: "OP09",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["ODYSSEY", "Straw Hat Crew"],
  attribute: "strike",
  effect:
    "[On Play] If you have 2 or more rested Characters, none of your {ODYSSEY} or {Straw Hat Crew} type Characters can be K.O.'d by effects until the end of your opponent's next turn.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "zoneCount",
            player: "self",
            zone: "character",
            comparison: "gte",
            value: 2,
            filters: [
              {
                filter: "state",
                value: "rested",
              },
            ],
          },
        ],
        actions: [
          {
            action: "cannotBeKod",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: "all",
              },
              filters: [
                {
                  filter: "anyOf",
                  filters: [
                    {
                      filter: "trait",
                      value: "ODYSSEY",
                      match: "exact",
                    },
                    {
                      filter: "trait",
                      value: "Straw Hat Crew",
                      match: "exact",
                    },
                  ],
                },
              ],
            },
            duration: "untilEndOfOpponentNextTurn",
            restriction: "byEffect",
          },
        ],
      },
    ],
  },
  i18n: op09NicoRobin033I18n,
};

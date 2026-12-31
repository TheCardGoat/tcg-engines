import type { LeaderCard } from "@tcg/op-types";
import { eb02MonkeyDLuffy010I18n } from "./eb02-010-monkey-d-luffy.i18n.ts";

export const eb02MonkeyDLuffy010: LeaderCard = {
  id: "EB02-010",
  canonicalId: "EB02-010",
  slug: "monkey-d-luffy/eb02-010",
  name: "Monkey.D.Luffy",
  printings: [
    {
      id: "EB02-010",
      artId: "EB02-010",
      setCode: "EB02",
      collectorNumber: "010",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB02-010.jpg",
      label: "Monkey.D.Luffy (010)",
    },
    {
      id: "EB02-010_p1",
      artId: "EB02-010_p1",
      setCode: "EB02",
      collectorNumber: "010",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB02-010_p1.jpg",
      label: "Monkey.D.Luffy (010) (Alternate Art)",
    },
    {
      id: "EB02-010_p2",
      artId: "EB02-010_p2",
      setCode: "EB02",
      collectorNumber: "010",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB02-010_p2.png",
    },
    {
      id: "EB02-010_p3",
      artId: "EB02-010_p3",
      setCode: "EB02",
      collectorNumber: "010",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB02-010_p3.png",
    },
  ],
  cardType: "leader",
  color: ["green", "purple"],
  rarity: "L",
  setId: "EB02",
  power: 5000,
  life: 4,
  traits: ["Straw Hat Crew"],
  attribute: "strike",
  effect:
    '[Activate: Main] [Once Per Turn] DON!! -2: If the only Characters on your field are "Straw Hat Crew" type Characters, set up to 2 of your DON!! cards as active. Then, this Leader gains +1000 power until the end of your opponent\'s next turn.',
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "returnDon",
            amount: 2,
          },
        ],
        actions: [
          {
            action: "conditional",
            predicate: {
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
                    { filter: "trait", value: "Straw Hat Crew", match: "exact", negate: true },
                  ],
                },
              ],
            },
            whenTrue: [
              {
                action: "setActive",
                target: { player: "self", zones: ["costArea"], count: { amount: 2, upTo: true } },
              },
              {
                action: "modifyPower",
                target: { player: "self", zones: ["leader"], count: { amount: 1 }, self: true },
                value: 1000,
                duration: "untilEndOfOpponentNextTurn",
              },
            ],
          },
        ],
        oncePerTurn: true,
        optional: true,
      },
    ],
  },
  i18n: eb02MonkeyDLuffy010I18n,
};

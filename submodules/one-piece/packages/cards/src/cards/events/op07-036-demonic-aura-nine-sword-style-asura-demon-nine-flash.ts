import type { EventCard } from "@tcg/op-types";
import { op07DemonicAuraNineSwordStyleAsuraDemonNineFlash036I18n } from "./op07-036-demonic-aura-nine-sword-style-asura-demon-nine-flash.i18n.ts";

export const op07DemonicAuraNineSwordStyleAsuraDemonNineFlash036: EventCard = {
  id: "OP07-036",
  canonicalId: "OP07-036",
  slug: "demonic-aura-nine-sword-style-asura-demon-nine-flash",
  name: "Demonic Aura Nine-Sword Style Asura Demon Nine Flash",
  printings: [
    {
      id: "OP07-036",
      artId: "OP07-036",
      setCode: "OP07",
      collectorNumber: "036",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-036.jpg",
    },
    {
      id: "OP07-036_p1",
      artId: "OP07-036_p1",
      setCode: "OP07",
      collectorNumber: "036",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-036_p1.png",
    },
  ],
  cardType: "event",
  color: ["green"],
  rarity: "R",
  setId: "OP07",
  cost: 2,
  traits: ["Supernovas", "Straw Hat Crew"],
  effect:
    "[Main] Up to 1 of your Leader or Character cards gains +3000 power during this turn. Then, you may rest 1 of your Characters with a cost of 3 or more. If you do, rest up to 1 of your opponent's Characters with a cost of 5 or less. [Trigger] Rest up to 1 of your opponent's Characters with a cost of 4 or less.",
  effects: {
    effects: [
      {
        trigger: "main",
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
            value: 3000,
            duration: "thisTurn",
          },
        ],
      },
      {
        trigger: "main",
        costs: [
          {
            cost: "restCards",
            amount: 1,
            filters: [
              {
                filter: "cardCategory",
                value: "character",
              },
              {
                filter: "cost",
                comparison: "gte",
                value: 3,
              },
            ],
          },
        ],
        actions: [
          {
            action: "rest",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 5,
                },
              ],
            },
          },
        ],
        optional: true,
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "rest",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 4,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: op07DemonicAuraNineSwordStyleAsuraDemonNineFlash036I18n,
};

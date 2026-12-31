import type { EventCard } from "@tcg/op-types";
import { op01RadicalBeam029I18n } from "./op01-029-radical-beam.i18n.ts";

export const op01RadicalBeam029: EventCard = {
  id: "OP01-029",
  canonicalId: "OP01-029",
  slug: "radical-beam",
  name: "Radical Beam!!",
  printings: [
    {
      id: "OP01-029",
      artId: "OP01-029",
      setCode: "OP01",
      collectorNumber: "029",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-029.jpg",
    },
    {
      id: "OP01-029_p2",
      artId: "OP01-029_p2",
      setCode: "OP01",
      collectorNumber: "029",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-029_p2.jpg",
    },
    {
      id: "OP01-029_p3",
      artId: "OP01-029_p3",
      setCode: "OP01",
      collectorNumber: "029",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-029_p3.jpg",
      label: "Radical Beam!! (Textured Foil)",
    },
    {
      id: "OP01-029_r1",
      artId: "OP01-029_r1",
      setCode: "OP01",
      collectorNumber: "029",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-029_r1.jpg",
    },
    {
      id: "OP01-029_p4",
      artId: "OP01-029_p4",
      setCode: "OP01",
      collectorNumber: "029",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-029_p4.png",
    },
  ],
  cardType: "event",
  color: ["red"],
  rarity: "UC",
  setId: "OP01",
  cost: 1,
  traits: ["Straw Hat Crew"],
  effect:
    "[Counter] Up to 1 of your Leader or Character cards gains +2000 power during this battle. Then, if you have 2 or less Life cards, that card gains an additional +2000 power.  This card has been officially errata'd.",
  effects: {
    effects: [
      {
        trigger: "counter",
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
            value: 2000,
            duration: "thisBattle",
          },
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
            value: 2000,
            duration: "thisBattle",
            previousActionTargets: true,
            condition: {
              condition: "lifeCount",
              player: "self",
              comparison: "lte",
              value: 2,
            },
          },
        ],
      },
    ],
  },
  i18n: op01RadicalBeam029I18n,
};

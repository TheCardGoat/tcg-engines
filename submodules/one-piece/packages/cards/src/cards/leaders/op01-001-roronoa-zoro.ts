import type { LeaderCard } from "@tcg/op-types";
import { op01RoronoaZoro001I18n } from "./op01-001-roronoa-zoro.i18n.ts";

export const op01RoronoaZoro001: LeaderCard = {
  id: "OP01-001",
  canonicalId: "OP01-001",
  slug: "roronoa-zoro/op01-001",
  name: "Roronoa Zoro",
  printings: [
    {
      id: "OP01-001",
      artId: "OP01-001",
      setCode: "OP01",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-001.jpg",
    },
    {
      id: "OP01-001_p1",
      artId: "OP01-001_p1",
      setCode: "OP01",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-001_p1.jpg",
    },
    {
      id: "OP01-001_p2",
      artId: "OP01-001_p2",
      setCode: "OP01",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-001_p2.png",
    },
  ],
  cardType: "leader",
  color: ["red"],
  rarity: "L",
  setId: "OP01",
  power: 5000,
  life: 5,
  traits: ["Supernovas", "Straw Hat Crew"],
  attribute: "slash",
  effect: "[DON!! x1] [Your Turn] All of your Characters gain +1000 power.",
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
          {
            condition: "turn",
            value: "your",
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: "all",
              },
            },
            value: 1000,
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: op01RoronoaZoro001I18n,
};

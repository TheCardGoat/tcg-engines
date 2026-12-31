import type { CharacterCard } from "@tcg/op-types";
import { op06RoronoaZoro118I18n } from "./op06-118-roronoa-zoro.i18n.ts";

export const op06RoronoaZoro118: CharacterCard = {
  id: "OP06-118",
  canonicalId: "OP06-118",
  slug: "roronoa-zoro/op06-118",
  name: "Roronoa Zoro",
  printings: [
    {
      id: "OP06-118",
      artId: "OP06-118",
      setCode: "OP06",
      collectorNumber: "118",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-118.jpg",
    },
    {
      id: "OP06-118_p1",
      artId: "OP06-118_p1",
      setCode: "OP06",
      collectorNumber: "118",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-118_p1.jpg",
    },
    {
      id: "OP06-118_p2",
      artId: "OP06-118_p2",
      setCode: "OP06",
      collectorNumber: "118",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-118_p2.jpg",
    },
    {
      id: "OP06-118_r1",
      artId: "OP06-118_r1",
      setCode: "OP06",
      collectorNumber: "118",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-118_r1.jpg",
    },
    {
      id: "OP06-118_r2",
      artId: "OP06-118_r2",
      setCode: "OP06",
      collectorNumber: "118",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-118_r2.jpg",
    },
    {
      id: "OP06-118_p4",
      artId: "OP06-118_p4",
      setCode: "OP06",
      collectorNumber: "118",
      rarity: "SEC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-118_p4.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "SEC",
  setId: "OP06",
  cost: 9,
  power: 9000,
  traits: ["Straw Hat Crew"],
  attribute: "slash",

  effect:
    "[When Attacking][Once Per Turn](1)(You may rest the specified number of DON!! cards in your cost area.): Set this Character as active.\n[Activate:Main][Once Per Turn](2)(You may rest the specified number of DON!! cards in your cost area.): Set this Character as active.",
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        costs: [
          {
            cost: "restDon",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "restDon",
            amount: 2,
          },
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
          },
        ],
        oncePerTurn: true,
      },
    ],
  },
  i18n: op06RoronoaZoro118I18n,
};

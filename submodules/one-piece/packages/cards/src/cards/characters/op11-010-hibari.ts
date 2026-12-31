import type { CharacterCard } from "@tcg/op-types";
import { op11Hibari010I18n } from "./op11-010-hibari.i18n.ts";

export const op11Hibari010: CharacterCard = {
  id: "OP11-010",
  canonicalId: "OP11-010",
  slug: "hibari/op11-010",
  name: "Hibari",
  printings: [
    {
      id: "OP11-010",
      artId: "OP11-010",
      setCode: "OP11",
      collectorNumber: "010",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP11-010.jpg",
    },
    {
      id: "OP11-010_p1",
      artId: "OP11-010_p1",
      setCode: "OP11",
      collectorNumber: "010",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP11-010_p1.jpg",
    },
    {
      id: "OP11-010_p2",
      artId: "OP11-010_p2",
      setCode: "OP11",
      collectorNumber: "010",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP11-010_p2.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "SR",
  setId: "OP11",
  cost: 5,
  power: 6000,
  traits: ["Navy", "SWORD"],
  attribute: "ranged",
  effect:
    '[On Play] Give up to 1 of your opponent\'s Characters −2000 power during this turn.\n[When Attacking] This Character gains +1000 power during this turn. Then, up to 1 of your "Navy" type Leader can also attack active Characters during this turn.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: -2000,
            duration: "thisTurn",
          },
        ],
      },
      {
        trigger: "whenAttacking",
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
            duration: "thisTurn",
          },
          {
            action: "canAttackActive",
            target: {
              player: "self",
              zones: ["leader"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "trait",
                  value: "Navy",
                  match: "exact",
                },
              ],
            },
            duration: "thisTurn",
          },
        ],
      },
    ],
  },
  i18n: op11Hibari010I18n,
};

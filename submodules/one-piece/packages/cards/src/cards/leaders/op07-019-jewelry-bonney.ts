import type { LeaderCard } from "@tcg/op-types";
import { op07JewelryBonney019I18n } from "./op07-019-jewelry-bonney.i18n.ts";

export const op07JewelryBonney019: LeaderCard = {
  id: "OP07-019",
  canonicalId: "OP07-019",
  slug: "jewelry-bonney/op07-019",
  name: "Jewelry Bonney",
  printings: [
    {
      id: "OP07-019",
      artId: "OP07-019",
      setCode: "OP07",
      collectorNumber: "019",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-019.jpg",
    },
    {
      id: "OP07-019_p1",
      artId: "OP07-019_p1",
      setCode: "OP07",
      collectorNumber: "019",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-019_p1.jpg",
    },
    {
      id: "OP07-019_p2",
      artId: "OP07-019_p2",
      setCode: "OP07",
      collectorNumber: "019",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-019_p2.jpg",
      label: "Jewelry Bonney (SPR)",
    },
    {
      id: "OP07-019_p3",
      artId: "OP07-019_p3",
      setCode: "OP07",
      collectorNumber: "019",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-019_p3.png",
    },
  ],
  cardType: "leader",
  color: ["green"],
  rarity: "L",
  setId: "OP07",
  power: 5000,
  life: 5,
  traits: ["Supernovas", "Bonney Pirates"],
  attribute: "special",

  effect:
    "[On Your Opponent's Attack] [Once Per Turn] (1) (You may rest the specified number of DON!! cards in your cost area.): Rest up to 1 of your opponent's Leader or Character cards.",
  effects: {
    effects: [
      {
        trigger: "onOpponentAttack",
        costs: [
          {
            cost: "restDon",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "rest",
            target: {
              player: "opponent",
              zones: ["leader", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
  },
  i18n: op07JewelryBonney019I18n,
};

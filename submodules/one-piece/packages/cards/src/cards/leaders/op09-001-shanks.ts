import type { LeaderCard } from "@tcg/op-types";
import { op09Shanks001I18n } from "./op09-001-shanks.i18n.ts";

export const op09Shanks001: LeaderCard = {
  id: "OP09-001",
  canonicalId: "OP09-001",
  slug: "shanks/op09-001",
  name: "Shanks",
  printings: [
    {
      id: "OP09-001",
      artId: "OP09-001",
      setCode: "OP09",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-001.jpg",
    },
    {
      id: "OP09-001_p1",
      artId: "OP09-001_p1",
      setCode: "OP09",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-001_p1.jpg",
    },
    {
      id: "OP09-001_p2",
      artId: "OP09-001_p2",
      setCode: "OP09",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-001_p2.png",
    },
  ],
  cardType: "leader",
  color: ["red"],
  rarity: "L",
  setId: "OP09",
  power: 5000,
  life: 5,
  traits: ["The Four Emperors", "Red-Haired Pirates"],
  attribute: "slash",
  effect:
    "[Once Per Turn] This effect can be activated when your opponent attacks. Give up to 1 of your opponent's Leader or Character cards −1000 power during this turn.",
  effects: {
    effects: [
      {
        trigger: "onOpponentAttack",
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
            value: -1000,
            duration: "thisTurn",
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
  },
  i18n: op09Shanks001I18n,
};

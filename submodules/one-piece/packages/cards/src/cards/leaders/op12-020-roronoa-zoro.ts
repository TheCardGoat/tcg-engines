import type { LeaderCard } from "@tcg/op-types";
import { op12RoronoaZoro020I18n } from "./op12-020-roronoa-zoro.i18n.ts";

export const op12RoronoaZoro020: LeaderCard = {
  id: "OP12-020",
  canonicalId: "OP12-020",
  slug: "roronoa-zoro/op12-020",
  name: "Roronoa Zoro",
  printings: [
    {
      id: "OP12-020",
      artId: "OP12-020",
      setCode: "OP12",
      collectorNumber: "020",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-020_9afESv6.jpg",
    },
    {
      id: "OP12-020_p1",
      artId: "OP12-020_p1",
      setCode: "OP12",
      collectorNumber: "020",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-020_p1_jkzz1zC.jpg",
    },
    {
      id: "OP12-020_p2",
      artId: "OP12-020_p2",
      setCode: "OP12",
      collectorNumber: "020",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-020_p2.png",
    },
    {
      id: "OP12-020_p3",
      artId: "OP12-020_p3",
      setCode: "OP12",
      collectorNumber: "020",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-020_p3.png",
    },
    {
      id: "OP12-020_p4",
      artId: "OP12-020_p4",
      setCode: "OP12",
      collectorNumber: "020",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-020_p4.png",
    },
    {
      id: "OP12-020_p5",
      artId: "OP12-020_p5",
      setCode: "OP12",
      collectorNumber: "020",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-020_p5.png",
    },
  ],
  cardType: "leader",
  color: ["green"],
  rarity: "L",
  setId: "OP12",
  power: 5000,
  life: 5,
  traits: ["Supernovas", "Straw Hat Crew"],
  attribute: "slash",
  effect:
    "[DON!! x3] [Activate: Main] [Once Per Turn] If this Leader battles your opponent's Character during this turn, set this Leader as active. Then, this Leader cannot attack your opponent's Characters with a base cost of 7 or less during this turn.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        conditions: [
          {
            condition: "donAttached",
            amount: 3,
          },
          {
            condition: "battledOpponentCharacterThisTurn",
          },
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["leader"],
              count: {
                amount: 1,
              },
              self: true,
            },
          },
          {
            action: "cannotAttackTargets",
            attacker: {
              player: "self",
              zones: ["leader"],
              count: {
                amount: 1,
              },
              self: true,
            },
            filters: [
              { filter: "cardCategory", value: "character" },
              { filter: "baseCost", comparison: "lte", value: 7 },
            ],
            duration: "thisTurn",
          },
        ],
        oncePerTurn: true,
      },
    ],
  },
  i18n: op12RoronoaZoro020I18n,
};

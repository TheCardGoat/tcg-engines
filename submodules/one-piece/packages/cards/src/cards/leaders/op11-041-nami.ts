import type { LeaderCard } from "@tcg/op-types";
import { op11Nami041I18n } from "./op11-041-nami.i18n.ts";

export const op11Nami041: LeaderCard = {
  id: "OP11-041",
  canonicalId: "OP11-041",
  slug: "nami/op11-041",
  name: "Nami",
  printings: [
    {
      id: "OP11-041",
      artId: "OP11-041",
      setCode: "OP11",
      collectorNumber: "041",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP11-041.jpg",
    },
    {
      id: "OP11-041_p1",
      artId: "OP11-041_p1",
      setCode: "OP11",
      collectorNumber: "041",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP11-041_p1.jpg",
    },
    {
      id: "OP11-041_p2",
      artId: "OP11-041_p2",
      setCode: "OP11",
      collectorNumber: "041",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP11-041_p2.png",
    },
    {
      id: "OP11-041_p3",
      artId: "OP11-041_p3",
      setCode: "OP11",
      collectorNumber: "041",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP11-041_p3.png",
    },
    {
      id: "OP11-041_p4",
      artId: "OP11-041_p4",
      setCode: "OP11",
      collectorNumber: "041",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP11-041_p4.png",
    },
  ],
  cardType: "leader",
  color: ["blue", "yellow"],
  rarity: "L",
  setId: "OP11",
  power: 5000,
  life: 4,
  traits: ["Straw Hat Crew"],
  attribute: "special",
  effect:
    "[Your Turn] [Once Per Turn] This effect can be activated when a card is removed from your or your opponent's Life cards. If you have 7 or less cards in your hand, draw 1 card.[DON!! x1] [On Your Opponent's Attack] [Once Per Turn] You may trash 1 card from your hand: This Leader gains +2000 power during this turn.",
  effects: {
    effects: [
      {
        trigger: "whenLifeRemoved",
        conditions: [
          {
            condition: "turn",
            value: "your",
          },
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1,
            condition: {
              condition: "handCount",
              player: "self",
              comparison: "lte",
              value: 7,
            },
          },
        ],
        oncePerTurn: true,
        optional: true,
      },
      {
        trigger: "onOpponentAttack",
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
        ],
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader"],
              count: {
                amount: 1,
              },
              self: true,
            },
            value: 2000,
            duration: "thisTurn",
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
  },
  i18n: op11Nami041I18n,
};

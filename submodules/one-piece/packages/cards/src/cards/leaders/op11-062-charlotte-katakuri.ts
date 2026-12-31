import type { LeaderCard } from "@tcg/op-types";
import { op11CharlotteKatakuri062I18n } from "./op11-062-charlotte-katakuri.i18n.ts";

export const op11CharlotteKatakuri062: LeaderCard = {
  id: "OP11-062",
  canonicalId: "OP11-062",
  slug: "charlotte-katakuri/op11-062",
  name: "Charlotte Katakuri",
  printings: [
    {
      id: "OP11-062",
      artId: "OP11-062",
      setCode: "OP11",
      collectorNumber: "062",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP11-062.jpg",
    },
    {
      id: "OP11-062_p1",
      artId: "OP11-062_p1",
      setCode: "OP11",
      collectorNumber: "062",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP11-062_p1.jpg",
    },
    {
      id: "OP11-062_p2",
      artId: "OP11-062_p2",
      setCode: "OP11",
      collectorNumber: "062",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP11-062_p2.png",
    },
  ],
  cardType: "leader",
  color: ["purple"],
  rarity: "L",
  setId: "OP11",
  power: 5000,
  life: 5,
  traits: ["Big Mom Pirates"],
  attribute: "strike",
  effect:
    "[When Attacking]/[On Your Opponent's Attack] [Once Per Turn] DON!! -1: Look at 1 card from the top of your opponent's deck. Then, this Leader gains +1000 power during this battle.",
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        costs: [
          {
            cost: "returnDon",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "lookAtTopDeckCard",
            player: "opponent",
          },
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
            value: 1000,
            duration: "thisBattle",
          },
        ],
        oncePerTurn: true,
        oncePerTurnKey: "katakuri-deck-look",
        optional: true,
      },
      {
        trigger: "onOpponentAttack",
        costs: [
          {
            cost: "returnDon",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "lookAtTopDeckCard",
            player: "opponent",
          },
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
            value: 1000,
            duration: "thisBattle",
          },
        ],
        oncePerTurn: true,
        oncePerTurnKey: "katakuri-deck-look",
        optional: true,
      },
    ],
  },
  i18n: op11CharlotteKatakuri062I18n,
};

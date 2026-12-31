import type { LeaderCard } from "@tcg/op-types";
import { op03CharlotteKatakuri099I18n } from "./op03-099-charlotte-katakuri.i18n.ts";

export const op03CharlotteKatakuri099: LeaderCard = {
  id: "OP03-099",
  canonicalId: "OP03-099",
  slug: "charlotte-katakuri/op03-099",
  name: "Charlotte Katakuri",
  printings: [
    {
      id: "OP03-099",
      artId: "OP03-099",
      setCode: "OP03",
      collectorNumber: "099",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-099.jpg",
    },
    {
      id: "OP03-099_p1",
      artId: "OP03-099_p1",
      setCode: "OP03",
      collectorNumber: "099",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-099_p1.jpg",
    },
    {
      id: "OP03-099_p2",
      artId: "OP03-099_p2",
      setCode: "OP03",
      collectorNumber: "099",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-099_p2.png",
    },
  ],
  cardType: "leader",
  color: ["yellow"],
  rarity: "L",
  setId: "OP03",
  power: 5000,
  life: 5,
  traits: ["Big Mom Pirates"],
  attribute: "strike",
  effect:
    "[DON!! x1] [When Attacking] Look at up to 1 card from the top of your or your opponent's Life cards, and place it at the top or bottom of the Life cards. Then, this Leader gains +1000 power during this battle.",
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "lookAtLife",
            player: "either",
            position: "topOrBottom",
            upTo: true,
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
      },
    ],
  },
  i18n: op03CharlotteKatakuri099I18n,
};

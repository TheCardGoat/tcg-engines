import type { LeaderCard } from "@tcg/op-types";
import { op09Buggy042I18n } from "./op09-042-buggy.i18n.ts";

export const op09Buggy042: LeaderCard = {
  id: "OP09-042",
  canonicalId: "OP09-042",
  slug: "buggy/op09-042",
  name: "Buggy",
  printings: [
    {
      id: "OP09-042",
      artId: "OP09-042",
      setCode: "OP09",
      collectorNumber: "042",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-042.jpg",
    },
    {
      id: "OP09-042_p1",
      artId: "OP09-042_p1",
      setCode: "OP09",
      collectorNumber: "042",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-042_p1.jpg",
    },
    {
      id: "OP09-042_p2",
      artId: "OP09-042_p2",
      setCode: "OP09",
      collectorNumber: "042",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-042_p2.png",
    },
  ],
  cardType: "leader",
  color: ["blue"],
  rarity: "L",
  setId: "OP09",
  power: 5000,
  life: 5,
  traits: ["The Four Emperors", "Cross Guild"],
  attribute: "slash",
  effect:
    '[Activate: Main] You may rest 5 of your DON!! cards and trash 1 card from your hand: Play up to 1 "Cross Guild" type Character card from your hand.',
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "restDon",
            amount: 5,
          },
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand",
            },
            count: {
              amount: 1,
              upTo: true,
            },
            filters: [
              {
                filter: "trait",
                value: "Cross Guild",
                match: "exact",
              },
              {
                filter: "cardCategory",
                value: "character",
              },
            ],
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op09Buggy042I18n,
};

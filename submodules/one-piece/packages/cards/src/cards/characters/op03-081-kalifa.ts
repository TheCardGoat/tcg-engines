import type { CharacterCard } from "@tcg/op-types";
import { op03Kalifa081I18n } from "./op03-081-kalifa.i18n.ts";

export const op03Kalifa081: CharacterCard = {
  id: "OP03-081",
  canonicalId: "OP03-081",
  slug: "kalifa/op03-081",
  name: "Kalifa",
  printings: [
    {
      id: "OP03-081",
      artId: "OP03-081",
      setCode: "OP03",
      collectorNumber: "081",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-081_vUclrLA.jpg",
    },
    {
      id: "OP03-081_OP04",
      artId: "OP03-081_OP04",
      setCode: "OP03",
      collectorNumber: "081",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-081_p1_cCn0Rtb.jpg",
    },
    {
      id: "OP03-081_p1",
      artId: "OP03-081_p1",
      setCode: "OP03",
      collectorNumber: "081",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-081_p1.jpg",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "R",
  setId: "OP03",
  cost: 4,
  power: 4000,
  counter: 2000,
  traits: ["CP9"],
  attribute: "special",

  effect:
    "[On Play] Draw 2 cards and trash 2 cards from your hand. Then, give up to 1 of your opponent's Characters -2 cost during this turn.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2,
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 2,
          },
          {
            action: "modifyCost",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: -2,
            duration: "thisTurn",
          },
        ],
      },
    ],
  },
  i18n: op03Kalifa081I18n,
};

import type { CharacterCard } from "@tcg/op-types";
import { op13EdwardNewgate042I18n } from "./op13-042-edward-newgate.i18n.ts";

export const op13EdwardNewgate042: CharacterCard = {
  id: "OP13-042",
  canonicalId: "OP13-042",
  slug: "edward-newgate/op13-042",
  name: "Edward.Newgate",
  printings: [
    {
      id: "OP13-042",
      artId: "OP13-042",
      setCode: "OP13",
      collectorNumber: "042",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-042_cORQUwo.jpg",
    },
    {
      id: "OP13-042_p1",
      artId: "OP13-042_p1",
      setCode: "OP13",
      collectorNumber: "042",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-042_p1_WwBji85.jpg",
    },
    {
      id: "OP13-042_p2",
      artId: "OP13-042_p2",
      setCode: "OP13",
      collectorNumber: "042",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP13-042_p2.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "SR",
  setId: "OP13",
  cost: 10,
  power: 12000,
  traits: ["The Four Emperors", "Whitebeard Pirates"],
  attribute: "special",
  effect:
    "[Blocker]\n[On Play] Draw 2 cards and trash 1 card from your hand. Then, give your Leader and 1 Character up to 2 rested DON!! cards each.",
  effects: {
    keywords: ["blocker"],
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
            amount: 1,
          },
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["leader"],
              count: {
                amount: 1,
              },
            },
            count: {
              amount: 2,
              upTo: true,
            },
            donState: "rested",
          },
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
            },
            count: {
              amount: 2,
              upTo: true,
            },
            donState: "rested",
          },
        ],
      },
    ],
  },
  i18n: op13EdwardNewgate042I18n,
};

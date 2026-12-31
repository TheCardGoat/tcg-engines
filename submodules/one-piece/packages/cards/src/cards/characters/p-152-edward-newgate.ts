import type { CharacterCard } from "@tcg/op-types";
import { pEdwardNewgate152I18n } from "./p-152-edward-newgate.i18n.ts";

export const pEdwardNewgate152: CharacterCard = {
  id: "P-152",
  canonicalId: "P-152",
  slug: "edward-newgate/p-152",
  name: "Edward.Newgate",
  printings: [
    {
      id: "P-152",
      artId: "P-152",
      setCode: "P",
      collectorNumber: "152",
      rarity: "P",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/P-152.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "P",
  setId: "P",
  cost: 10,
  power: 12000,
  traits: ["The Four Emperors", "Whitebeard Pirates"],
  attribute: "special",
  effect:
    "[On Play] Your Leader and all of your Characters gain +2000 power during this turn. Then, K.O. up to 1 of your opponent's Characters with 3000 power or less.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: "all",
              },
            },
            value: 2000,
            duration: "thisTurn",
          },
          {
            action: "ko",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "power",
                  comparison: "lte",
                  value: 3000,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: pEdwardNewgate152I18n,
};

import type { CharacterCard } from "@tcg/op-types";
import { op05BartholomewKuma011I18n } from "./op05-011-bartholomew-kuma.i18n.ts";

export const op05BartholomewKuma011: CharacterCard = {
  id: "OP05-011",
  canonicalId: "OP05-011",
  slug: "bartholomew-kuma/op05-011",
  name: "Bartholomew Kuma",
  printings: [
    {
      id: "OP05-011",
      artId: "OP05-011",
      setCode: "OP05",
      collectorNumber: "011",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-011.jpg",
    },
    {
      id: "OP05-011_p1",
      artId: "OP05-011_p1",
      setCode: "OP05",
      collectorNumber: "011",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-011_p1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "C",
  setId: "OP05",
  cost: 2,
  power: 2000,
  counter: 1000,
  traits: ["The Seven Warlords of the Sea", "Revolutionary Army"],
  attribute: "strike",
  effect:
    "[On Play] K.O. up to 1 of your opponent's Characters with 2000 power or less. [Trigger] If your Leader is multicolored, play this card.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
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
                  value: 2000,
                },
              ],
            },
          },
        ],
      },
      {
        trigger: "trigger",
        conditions: [
          {
            condition: "leaderMulticolored",
          },
        ],
        actions: [
          {
            action: "playThisCard",
          },
        ],
      },
    ],
  },
  i18n: op05BartholomewKuma011I18n,
};

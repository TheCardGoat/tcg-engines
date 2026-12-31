import type { CharacterCard } from "@tcg/op-types";
import { st38Mr3Galdino011I18n } from "./st38-011-mr-3-galdino.i18n.ts";

export const st38Mr3Galdino011: CharacterCard = {
  id: "ST38-011",
  canonicalId: "ST38-011",
  slug: "mr-3-galdino/st38-011",
  name: "Mr.3(Galdino)",
  printings: [
    {
      id: "ST38-011",
      artId: "ST38-011",
      setCode: "ST38",
      collectorNumber: "011",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-011.png",
    },
    {
      id: "ST38-011_p1",
      artId: "ST38-011_p1",
      setCode: "ST38",
      collectorNumber: "011",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-011_p1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "C",
  setId: "ST38",
  cost: 3,
  power: 2000,
  counter: 2000,
  traits: ["Baroque Works"],
  attribute: "special",
  effect:
    "[On Play] Draw 1 card and trash 1 card from your hand.\n[On K.O.] K.O. up to 1 of your opponent's Characters with a cost of 2 or less.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1,
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1,
          },
        ],
      },
      {
        trigger: "onKo",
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
                  filter: "cost",
                  comparison: "lte",
                  value: 2,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: st38Mr3Galdino011I18n,
};

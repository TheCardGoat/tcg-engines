import type { CharacterCard } from "@tcg/op-types";
import { op09Hongo011I18n } from "./op09-011-hongo.i18n.ts";

export const op09Hongo011: CharacterCard = {
  id: "OP09-011",
  canonicalId: "OP09-011",
  slug: "hongo",
  name: "Hongo",
  printings: [
    {
      id: "OP09-011",
      artId: "OP09-011",
      setCode: "OP09",
      collectorNumber: "011",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-011.jpg",
    },
    {
      id: "OP09-011_p1",
      artId: "OP09-011_p1",
      setCode: "OP09",
      collectorNumber: "011",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-011_p1.png",
    },
    {
      id: "OP09-011_p2",
      artId: "OP09-011_p2",
      setCode: "OP09",
      collectorNumber: "011",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-011_p2.png",
    },
    {
      id: "OP09-011_p3",
      artId: "OP09-011_p3",
      setCode: "OP09",
      collectorNumber: "011",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-011_p3.png",
    },
    {
      id: "OP09-011_r1",
      artId: "OP09-011_r1",
      setCode: "OP09",
      collectorNumber: "011",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-011_r1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "UC",
  setId: "OP09",
  cost: 3,
  power: 3000,
  counter: 2000,
  traits: ["Red-Haired Pirates"],
  attribute: "strike",
  effect:
    '[Activate: Main] You may rest this Character: If your Leader has the "Red-Haired Pirates" type, give up to 1 of your opponent\'s Characters −2000 power during this turn.',
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "restThisCard",
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: -2000,
            duration: "thisTurn",
            condition: {
              condition: "leaderTrait",
              trait: "Red-Haired Pirates",
              match: "exact",
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op09Hongo011I18n,
};

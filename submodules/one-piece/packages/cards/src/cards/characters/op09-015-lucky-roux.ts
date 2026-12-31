import type { CharacterCard } from "@tcg/op-types";
import { op09LuckyRoux015I18n } from "./op09-015-lucky-roux.i18n.ts";

export const op09LuckyRoux015: CharacterCard = {
  id: "OP09-015",
  canonicalId: "OP09-015",
  slug: "lucky-roux/op09-015",
  name: "Lucky.Roux",
  printings: [
    {
      id: "OP09-015",
      artId: "OP09-015",
      setCode: "OP09",
      collectorNumber: "015",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-015.jpg",
    },
    {
      id: "OP09-015_p1",
      artId: "OP09-015_p1",
      setCode: "OP09",
      collectorNumber: "015",
      rarity: "TR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-015_p1.jpg",
    },
    {
      id: "OP09-015_r1",
      artId: "OP09-015_r1",
      setCode: "OP09",
      collectorNumber: "015",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-015_r1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "R",
  setId: "OP09",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Red-Haired Pirates"],
  attribute: "ranged",
  effect:
    '[Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.)\n[On K.O.] If your Leader has the "Red-Haired Pirates" type, K.O. up to 1 of your opponent\'s Characters with a base power of 6000 or less.',
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "onKo",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Red-Haired Pirates",
            match: "exact",
          },
        ],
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
                  filter: "basePower",
                  comparison: "lte",
                  value: 6000,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: op09LuckyRoux015I18n,
};

import type { CharacterCard } from "@tcg/op-types";
import { eb01TonyTonyChopper006I18n } from "./eb01-006-tony-tony-chopper.i18n.ts";

export const eb01TonyTonyChopper006: CharacterCard = {
  id: "EB01-006",
  canonicalId: "EB01-006",
  slug: "tony-tony-chopper/eb01-006",
  name: "Tony Tony.Chopper",
  printings: [
    {
      id: "EB01-006",
      artId: "EB01-006",
      setCode: "EB01",
      collectorNumber: "006",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB01-006.jpg",
    },
    {
      id: "EB01-006_p1",
      artId: "EB01-006_p1",
      setCode: "EB01",
      collectorNumber: "006",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB01-006_p1.jpg",
    },
    {
      id: "EB01-006_p2",
      artId: "EB01-006_p2",
      setCode: "EB01",
      collectorNumber: "006",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB01-006_p2.jpg",
    },
    {
      id: "EB01-006_p3",
      artId: "EB01-006_p3",
      setCode: "EB01",
      collectorNumber: "006",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB01-006_p3.png",
    },
    {
      id: "EB01-006_r1",
      artId: "EB01-006_r1",
      setCode: "EB01",
      collectorNumber: "006",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB01-006_r1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "SR",
  setId: "EB01",
  cost: 3,
  power: 4000,
  counter: 1000,
  traits: ["Animal", "Straw Hat Crew"],
  attribute: "strike",
  effect:
    "[Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.)[DON!! x2][When Attacking] Give up to 1 of your opponent's Characters -3000 power during this turn.",
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "whenAttacking",
        conditions: [
          {
            condition: "donAttached",
            amount: 2,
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
            value: -3000,
            duration: "thisTurn",
          },
        ],
      },
    ],
  },
  i18n: eb01TonyTonyChopper006I18n,
};

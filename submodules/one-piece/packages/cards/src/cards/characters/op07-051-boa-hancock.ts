import type { CharacterCard } from "@tcg/op-types";
import { op07BoaHancock051I18n } from "./op07-051-boa-hancock.i18n.ts";

export const op07BoaHancock051: CharacterCard = {
  id: "OP07-051",
  canonicalId: "OP07-051",
  slug: "boa-hancock/op07-051",
  name: "Boa Hancock",
  printings: [
    {
      id: "OP07-051",
      artId: "OP07-051",
      setCode: "OP07",
      collectorNumber: "051",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-051.jpg",
    },
    {
      id: "OP07-051_p1",
      artId: "OP07-051_p1",
      setCode: "OP07",
      collectorNumber: "051",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-051_p1.jpg",
    },
    {
      id: "OP07-051_p2",
      artId: "OP07-051_p2",
      setCode: "OP07",
      collectorNumber: "051",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-051_p2.jpg",
    },
    {
      id: "OP07-051_p3",
      artId: "OP07-051_p3",
      setCode: "OP07",
      collectorNumber: "051",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-051_p3.jpg",
    },
    {
      id: "OP07-051_p4",
      artId: "OP07-051_p4",
      setCode: "OP07",
      collectorNumber: "051",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-051_p4.png",
    },
    {
      id: "OP07-051_p5",
      artId: "OP07-051_p5",
      setCode: "OP07",
      collectorNumber: "051",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-051_p5.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "SR",
  setId: "OP07",
  cost: 6,
  power: 8000,
  traits: ["The Seven Warlords of the Sea", "Kuja Pirates"],
  attribute: "special",

  effect:
    "[On Play] Up to 1 of your opponent's Characters other than [Monkey.D.Luffy] cannot attack until the end of your opponent's next turn. Then, place up to 1 Character with a cost of 1 or less at the bottom of the owner's deck.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "cannotAttack",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "excludeName",
                  value: "Monkey.D.Luffy",
                },
              ],
            },
            duration: "untilEndOfOpponentNextTurn",
          },
          {
            action: "returnToDeck",
            target: {
              player: "any",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 1,
                },
              ],
            },
            position: "bottom",
          },
        ],
      },
    ],
  },
  i18n: op07BoaHancock051I18n,
};

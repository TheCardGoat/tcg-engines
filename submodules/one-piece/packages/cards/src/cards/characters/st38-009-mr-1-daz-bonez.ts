import type { CharacterCard } from "@tcg/op-types";
import { st38Mr1DazBonez009I18n } from "./st38-009-mr-1-daz-bonez.i18n.ts";

export const st38Mr1DazBonez009: CharacterCard = {
  id: "ST38-009",
  canonicalId: "ST38-009",
  slug: "mr-1-daz-bonez/st38-009",
  name: "Mr.1(Daz.Bonez)",
  printings: [
    {
      id: "ST38-009",
      artId: "ST38-009",
      setCode: "ST38",
      collectorNumber: "009",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-009.png",
    },
    {
      id: "ST38-009_p1",
      artId: "ST38-009_p1",
      setCode: "ST38",
      collectorNumber: "009",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-009_p1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "C",
  setId: "ST38",
  cost: 5,
  power: 6000,
  traits: ["Baroque Works"],
  attribute: "slash",
  effect:
    "If you have 10 or more cards in your trash, this Character gains [Rush].\n(This card can attack on the turn in which it is played.)",
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "zoneCount",
            player: "self",
            zone: "trash",
            comparison: "gte",
            value: 10,
          },
        ],
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            keyword: "rush",
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: st38Mr1DazBonez009I18n,
};

import type { CharacterCard } from "@tcg/op-types";
import { st38Mr5Gem013I18n } from "./st38-013-mr-5-gem.i18n.ts";

export const st38Mr5Gem013: CharacterCard = {
  id: "ST38-013",
  canonicalId: "ST38-013",
  slug: "mr-5-gem/st38-013",
  name: "Mr.5(Gem)",
  printings: [
    {
      id: "ST38-013",
      artId: "ST38-013",
      setCode: "ST38",
      collectorNumber: "013",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-013.png",
    },
    {
      id: "ST38-013_p1",
      artId: "ST38-013_p1",
      setCode: "ST38",
      collectorNumber: "013",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-013_p1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "C",
  setId: "ST38",
  cost: 6,
  power: 7000,
  counter: 1000,
  traits: ["Baroque Works"],
  attribute: "special",
  effect:
    "[On Play] If your Leader's type includes \"Baroque Works\" and your opponent has 2 or more Characters with a base cost of 4 or more, K.O. up to 1 of your opponent's Characters with a cost of 5 or less.\n[On K.O.] If your opponent has 6 or more cards in their hand, your opponent trashes 2 cards from their hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          { condition: "leaderTrait", trait: "Baroque Works", match: "includes" },
          {
            condition: "zoneCount",
            player: "opponent",
            zone: "character",
            comparison: "gte",
            value: 2,
            filters: [{ filter: "baseCost", comparison: "gte", value: 4 }],
          },
        ],
        actions: [
          {
            action: "ko",
            target: {
              player: "opponent",
              zones: ["character"],
              count: { amount: 1, upTo: true },
              filters: [{ filter: "cost", comparison: "lte", value: 5 }],
            },
          },
        ],
      },
      {
        trigger: "onKo",
        conditions: [{ condition: "handCount", player: "opponent", comparison: "gte", value: 6 }],
        actions: [{ action: "trashFromHand", player: "opponent", amount: 2 }],
      },
    ],
  },
  i18n: st38Mr5Gem013I18n,
};

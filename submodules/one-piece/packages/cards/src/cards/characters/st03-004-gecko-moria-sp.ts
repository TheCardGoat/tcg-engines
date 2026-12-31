import type { CharacterCard } from "@tcg/op-types";
import { op08GeckoMoriaSp004I18n } from "./st03-004-gecko-moria-sp.i18n.ts";

export const op08GeckoMoriaSp004: CharacterCard = {
  id: "ST03-004",
  canonicalId: "ST03-004",
  slug: "gecko-moria-sp",
  name: "Gecko Moria",
  alternateNames: ["Gecko Moria"],
  printings: [
    {
      id: "ST03-004",
      artId: "ST03-004",
      setCode: "ST03",
      collectorNumber: "004",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST03-004_p1.jpg",
      label: "Gecko Moria (SP)",
    },
    {
      id: "ST03-004_p1",
      artId: "ST03-004_p1",
      setCode: "ST03",
      collectorNumber: "004",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST03-004_p1.png",
    },
    {
      id: "ST03-004_p3",
      artId: "ST03-004_p3",
      setCode: "ST03",
      collectorNumber: "004",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST03-004_p3.png",
    },
    {
      id: "ST03-004_r1",
      artId: "ST03-004_r1",
      setCode: "ST03",
      collectorNumber: "004",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST03-004_r1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST03",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["The Seven Warlords of the Sea", "Thriller Bark Pirates"],
  attribute: "special",
  effect:
    "[On Play] Add up to 1 [The Seven Warlords of the Sea] or [Thriller Bark Pirates] type Character with a cost of 4 or less other than [Gecko Moria] from your trash to your hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "self",
              zones: ["trash"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "anyOf",
                  filters: [
                    {
                      filter: "trait",
                      value: "The Seven Warlords of the Sea",
                      match: "exact",
                    },
                    {
                      filter: "trait",
                      value: "Thriller Bark Pirates",
                      match: "exact",
                    },
                  ],
                },
                {
                  filter: "cardCategory",
                  value: "character",
                },
                {
                  filter: "excludeName",
                  value: "Gecko Moria",
                },
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 4,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: op08GeckoMoriaSp004I18n,
};

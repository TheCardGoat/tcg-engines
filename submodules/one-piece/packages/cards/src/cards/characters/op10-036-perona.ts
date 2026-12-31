import type { CharacterCard } from "@tcg/op-types";
import { op10Perona036I18n } from "./op10-036-perona.i18n.ts";

export const op10Perona036: CharacterCard = {
  id: "OP10-036",
  canonicalId: "OP10-036",
  slug: "perona/op10-036",
  name: "Perona",
  printings: [
    {
      id: "OP10-036",
      artId: "OP10-036",
      setCode: "OP10",
      collectorNumber: "036",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-036.jpg",
    },
    {
      id: "OP10-036_r1",
      artId: "OP10-036_r1",
      setCode: "OP10",
      collectorNumber: "036",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-036_r1.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "C",
  setId: "OP10",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["ODYSSEY", "Muggy Kingdom", "Thriller Bark Pirates"],
  attribute: "special",
  effect:
    "[Your Turn] [Once Per Turn] If a Character is rested by your effect, set up to 1 of your DON!! cards as active.",
  effects: {
    effects: [
      {
        trigger: "whenCharacterRestedByEffect",
        conditions: [
          {
            condition: "turn",
            value: "your",
          },
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["costArea"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
          },
        ],
        oncePerTurn: true,
      },
    ],
  },
  i18n: op10Perona036I18n,
};

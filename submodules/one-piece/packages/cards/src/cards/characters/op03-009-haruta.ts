import type { CharacterCard } from "@tcg/op-types";
import { op03Haruta009I18n } from "./op03-009-haruta.i18n.ts";

export const op03Haruta009: CharacterCard = {
  id: "OP03-009",
  canonicalId: "OP03-009",
  slug: "haruta/op03-009",
  name: "Haruta",
  printings: [
    {
      id: "OP03-009",
      artId: "OP03-009",
      setCode: "OP03",
      collectorNumber: "009",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-009.jpg",
    },
    {
      id: "OP03-009_r1",
      artId: "OP03-009_r1",
      setCode: "OP03",
      collectorNumber: "009",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-009_r1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "C",
  setId: "OP03",
  cost: 2,
  power: 3000,
  counter: 1000,
  traits: ["Whitebeard Pirates"],
  attribute: "slash",
  effect:
    "[Activate:Main] [Once Per Turn] Give up to 1 rested DON!! card to your Leader or 1 of your Characters.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        actions: [
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
              },
            },
            count: {
              amount: 1,
              upTo: true,
            },
            donState: "rested",
          },
        ],
        oncePerTurn: true,
      },
    ],
  },
  i18n: op03Haruta009I18n,
};

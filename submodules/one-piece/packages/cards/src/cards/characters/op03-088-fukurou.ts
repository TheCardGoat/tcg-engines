import type { CharacterCard } from "@tcg/op-types";
import { op03Fukurou088I18n } from "./op03-088-fukurou.i18n.ts";

export const op03Fukurou088: CharacterCard = {
  id: "OP03-088",
  canonicalId: "OP03-088",
  slug: "fukurou",
  name: "Fukurou",
  printings: [
    {
      id: "OP03-088",
      artId: "OP03-088",
      setCode: "OP03",
      collectorNumber: "088",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-088.jpg",
    },
    {
      id: "OP03-088_p1",
      artId: "OP03-088_p1",
      setCode: "OP03",
      collectorNumber: "088",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-088_p1.png",
    },
    {
      id: "OP03-088_p2",
      artId: "OP03-088_p2",
      setCode: "OP03",
      collectorNumber: "088",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-088_p2.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "UC",
  setId: "OP03",
  cost: 3,
  power: 3000,
  counter: 1000,
  traits: ["CP9"],
  attribute: "strike",
  effect:
    "This Character cannot be K.O.'d by effects. [Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.)",
  effects: {
    keywords: ["blocker"],
    permanentEffects: [
      {
        actions: [
          {
            action: "cannotBeKod",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            duration: "permanent",
            restriction: "byEffect",
          },
        ],
      },
    ],
  },
  i18n: op03Fukurou088I18n,
};

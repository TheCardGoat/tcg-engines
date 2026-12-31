import type { CharacterCard } from "@tcg/op-types";
import { op03Vergo079I18n } from "./op03-079-vergo.i18n.ts";

export const op03Vergo079: CharacterCard = {
  id: "OP03-079",
  canonicalId: "OP03-079",
  slug: "vergo/op03-079",
  name: "Vergo",
  printings: [
    {
      id: "OP03-079",
      artId: "OP03-079",
      setCode: "OP03",
      collectorNumber: "079",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-079.jpg",
    },
    {
      id: "OP03-079_p3",
      artId: "OP03-079_p3",
      setCode: "OP03",
      collectorNumber: "079",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-079_p3.jpg",
    },
    {
      id: "OP03-079_p4",
      artId: "OP03-079_p4",
      setCode: "OP03",
      collectorNumber: "079",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-079_p4.jpg",
      label: "Vergo (Full Art)",
    },
    {
      id: "OP03-079_r2",
      artId: "OP03-079_r2",
      setCode: "OP03",
      collectorNumber: "079",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-079_r2.jpg",
      label: "Vergo (Reprint)",
    },
    {
      id: "OP03-079_r1",
      artId: "OP03-079_r1",
      setCode: "OP03",
      collectorNumber: "079",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-079_r1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "UC",
  setId: "OP03",
  cost: 5,
  power: 5000,
  counter: 2000,
  traits: ["Navy", "Donquixote Pirates"],
  attribute: "strike",
  effect: "[DON!! x1] This Character cannot be K.O.'d in battle.",
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
        ],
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
            restriction: "inBattle",
          },
        ],
      },
    ],
  },
  i18n: op03Vergo079I18n,
};

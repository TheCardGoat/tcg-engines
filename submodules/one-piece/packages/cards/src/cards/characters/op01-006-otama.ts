import type { CharacterCard } from "@tcg/op-types";
import { op01Otama006I18n } from "./op01-006-otama.i18n.ts";

export const op01Otama006: CharacterCard = {
  id: "OP01-006",
  canonicalId: "OP01-006",
  slug: "otama/op01-006",
  name: "Otama",
  printings: [
    {
      id: "OP01-006",
      artId: "OP01-006",
      setCode: "OP01",
      collectorNumber: "006",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-006.jpg",
    },
    {
      id: "OP01-006_p3",
      artId: "OP01-006_p3",
      setCode: "OP01",
      collectorNumber: "006",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-006_p3.jpg",
      label: "Otama (Jolly Roger Foil)",
    },
    {
      id: "OP01-006_p4",
      artId: "OP01-006_p4",
      setCode: "OP01",
      collectorNumber: "006",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-006_p4.jpg",
      label: "Otama (Full Art)",
    },
    {
      id: "OP01-006_p5",
      artId: "OP01-006_p5",
      setCode: "OP01",
      collectorNumber: "006",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-006_p5.jpg",
      label: "Otama (Alternate Art)",
    },
    {
      id: "OP01-006_r1",
      artId: "OP01-006_r1",
      setCode: "OP01",
      collectorNumber: "006",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-006_r1.jpg",
    },
    {
      id: "OP01-006_p1",
      artId: "OP01-006_p1",
      setCode: "OP01",
      collectorNumber: "006",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-006_p1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "UC",
  setId: "OP01",
  cost: 1,
  power: 0,
  counter: 2000,
  traits: ["Land of Wano"],
  attribute: "special",
  effect:
    "[On Play] Give up to 1 of your opponent's Characters -2000 power during this turn.  This card has been officially errata'd.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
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
            value: -2000,
            duration: "thisTurn",
          },
        ],
      },
    ],
  },
  i18n: op01Otama006I18n,
};

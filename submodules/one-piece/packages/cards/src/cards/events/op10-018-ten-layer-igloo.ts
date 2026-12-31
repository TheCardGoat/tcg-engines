import type { EventCard } from "@tcg/op-types";
import { op10TenLayerIgloo018I18n } from "./op10-018-ten-layer-igloo.i18n.ts";

export const op10TenLayerIgloo018: EventCard = {
  id: "OP10-018",
  canonicalId: "OP10-018",
  slug: "ten-layer-igloo",
  name: "Ten-Layer Igloo",
  printings: [
    {
      id: "OP10-018",
      artId: "OP10-018",
      setCode: "OP10",
      collectorNumber: "018",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-018.jpg",
    },
    {
      id: "OP10-018_OO8g5lU",
      artId: "OP10-018_OO8g5lU",
      setCode: "OP10",
      collectorNumber: "018",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-018.jpg",
    },
    {
      id: "OP10-018_r1",
      artId: "OP10-018_r1",
      setCode: "OP10",
      collectorNumber: "018",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-018_r1.jpg",
      label: "Ten-Layer Igloo (Reprint)",
    },
    {
      id: "OP10-018_p2",
      artId: "OP10-018_p2",
      setCode: "OP10",
      collectorNumber: "018",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-018_p2.png",
    },
  ],
  cardType: "event",
  color: ["red"],
  rarity: "C",
  setId: "OP10",
  cost: 2,
  trigger: "Up to 1 of your Leader or Character cards gains +1000 power during this turn.",
  traits: ["Punk Hazard", "Donquixote Pirates"],
  effect:
    "[Counter] Up to 1 of your Leader or Character cards gains +3000 power during this battle. Then, give up to 1 of your opponent's Leader or Character cards −2000 power during this turn.",
  effects: {
    effects: [
      {
        trigger: "counter",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: 3000,
            duration: "thisBattle",
          },
          {
            action: "modifyPower",
            target: {
              player: "opponent",
              zones: ["leader", "character"],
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
      {
        trigger: "trigger",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: { amount: 1, upTo: true },
            },
            value: 1000,
            duration: "thisTurn",
          },
        ],
      },
    ],
  },
  i18n: op10TenLayerIgloo018I18n,
};

import type { EventCard } from "@tcg/op-types";
import { prb01BlastBreathJollyRogerFoil016I18n } from "./st04-016-blast-breath-jolly-roger-foil.i18n.ts";

export const prb01BlastBreathJollyRogerFoil016: EventCard = {
  id: "ST04-016",
  canonicalId: "ST04-016",
  slug: "blast-breath-jolly-roger-foil",
  name: "Blast Breath",
  printings: [
    {
      id: "ST04-016",
      artId: "ST04-016",
      setCode: "ST04",
      collectorNumber: "016",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST04-016_p2.png",
      label: "Blast Breath (Jolly Roger Foil)",
    },
    {
      id: "ST04-016_p3",
      artId: "ST04-016_p3",
      setCode: "ST04",
      collectorNumber: "016",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST04-016_p3.jpg",
      label: "Blast Breath (Textured Foil)",
    },
    {
      id: "ST04-016_r1",
      artId: "ST04-016_r1",
      setCode: "ST04",
      collectorNumber: "016",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST04-016_r1.jpg",
    },
    {
      id: "ST04-016_p2",
      artId: "ST04-016_p2",
      setCode: "ST04",
      collectorNumber: "016",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST04-016_p2.png",
    },
    {
      id: "ST04-016_p4",
      artId: "ST04-016_p4",
      setCode: "ST04",
      collectorNumber: "016",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST04-016_p4.png",
    },
  ],
  cardType: "event",
  color: ["purple"],
  rarity: "C",
  setId: "ST04",
  cost: 1,
  traits: ["The Four Emperors", "Animal Kingdom Pirates"],
  effect:
    "[Counter] DON!! -1 (You may return the specified number of DON!! cards from your field to your DON!! deck.): Up to 1 of your Leader or Character cards gains +4000 power during this battle.",
  effects: {
    effects: [
      {
        trigger: "counter",
        costs: [
          {
            cost: "returnDon",
            amount: 1,
          },
        ],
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
            value: 4000,
            duration: "thisBattle",
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: prb01BlastBreathJollyRogerFoil016I18n,
};

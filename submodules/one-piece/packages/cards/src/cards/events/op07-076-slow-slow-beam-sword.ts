import type { EventCard } from "@tcg/op-types";
import { op07SlowSlowBeamSword076I18n } from "./op07-076-slow-slow-beam-sword.i18n.ts";

export const op07SlowSlowBeamSword076: EventCard = {
  id: "OP07-076",
  canonicalId: "OP07-076",
  slug: "slow-slow-beam-sword",
  name: "Slow-Slow Beam Sword",
  printings: [
    {
      id: "OP07-076",
      artId: "OP07-076",
      setCode: "OP07",
      collectorNumber: "076",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-076.jpg",
    },
    {
      id: "OP07-076_p1",
      artId: "OP07-076_p1",
      setCode: "OP07",
      collectorNumber: "076",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-076_p1.jpg",
    },
    {
      id: "OP07-076_r1",
      artId: "OP07-076_r1",
      setCode: "OP07",
      collectorNumber: "076",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-076_r1.png",
    },
  ],
  cardType: "event",
  color: ["purple"],
  rarity: "C",
  setId: "OP07",
  cost: 2,
  traits: ["Foxy Pirates"],
  effect:
    "[Counter] DON!! -1 (You may return the specified number of DON!! cards from your field to your DON!! deck.): Up to 1 of your Leader or Character cards gains +2000 power during this battle. Then, rest up to 1 of your opponent's Characters. [Trigger] Add up to 1 DON!! card from your DON!! deck and set it as active.",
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
            value: 2000,
            duration: "thisBattle",
          },
          {
            action: "rest",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
          },
        ],
        optional: true,
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "addDon",
            count: {
              amount: 1,
              upTo: true,
            },
            state: "active",
          },
        ],
      },
    ],
  },
  i18n: op07SlowSlowBeamSword076I18n,
};

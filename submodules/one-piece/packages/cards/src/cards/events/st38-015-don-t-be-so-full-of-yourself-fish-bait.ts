import type { EventCard } from "@tcg/op-types";
import { st38DonTBeSoFullOfYourselfFishBait015I18n } from "./st38-015-don-t-be-so-full-of-yourself-fish-bait.i18n.ts";

export const st38DonTBeSoFullOfYourselfFishBait015: EventCard = {
  id: "ST38-015",
  canonicalId: "ST38-015",
  slug: "don-t-be-so-full-of-yourself-fish-bait/st38-015",
  name: "Don't Be So Full of Yourself. Fish Bait.",
  printings: [
    {
      id: "ST38-015",
      artId: "ST38-015",
      setCode: "ST38",
      collectorNumber: "015",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-015.png",
    },
    {
      id: "ST38-015_p1",
      artId: "ST38-015_p1",
      setCode: "ST38",
      collectorNumber: "015",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-015_p1.png",
    },
  ],
  cardType: "event",
  color: ["blue"],
  rarity: "C",
  setId: "ST38",
  cost: 1,
  traits: ["The Seven Warlords of the Sea", "Baroque Works"],
  effect:
    "[Main] If your Leader's type includes \"Baroque Works\", return up to 1 Character with a cost of 2 or less to the owner's hand or place it at the bottom of the owner's deck.\n[Counter] Your Leader gains +3000 power during this battle.",
  effects: {
    effects: [
      {
        trigger: "main",
        conditions: [{ condition: "leaderTrait", trait: "Baroque Works", match: "includes" }],
        actions: [
          {
            action: "choice",
            options: [
              [
                {
                  action: "returnToHand",
                  target: {
                    player: "any",
                    zones: ["character"],
                    count: { amount: 1, upTo: true },
                    filters: [{ filter: "cost", comparison: "lte", value: 2 }],
                  },
                },
              ],
              [
                {
                  action: "returnToDeck",
                  target: {
                    player: "any",
                    zones: ["character"],
                    count: { amount: 1, upTo: true },
                    filters: [{ filter: "cost", comparison: "lte", value: 2 }],
                  },
                  position: "bottom",
                },
              ],
            ],
          },
        ],
      },
      {
        trigger: "counter",
        actions: [
          {
            action: "modifyPower",
            target: { player: "self", zones: ["leader"], count: { amount: 1 } },
            value: 3000,
            duration: "thisBattle",
          },
        ],
      },
    ],
  },
  i18n: st38DonTBeSoFullOfYourselfFishBait015I18n,
};

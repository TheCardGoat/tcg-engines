import type { EventCard } from "@tcg/op-types";
import { st38DoYouRealizeWhoIAm016I18n } from "./st38-016-do-you-realize-who-i-am.i18n.ts";

export const st38DoYouRealizeWhoIAm016: EventCard = {
  id: "ST38-016",
  canonicalId: "ST38-016",
  slug: "do-you-realize-who-i-am/st38-016",
  name: "Do You Realize Who I Am?!",
  printings: [
    {
      id: "ST38-016",
      artId: "ST38-016",
      setCode: "ST38",
      collectorNumber: "016",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-016.png",
    },
    {
      id: "ST38-016_p1",
      artId: "ST38-016_p1",
      setCode: "ST38",
      collectorNumber: "016",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-016_p1.png",
    },
  ],
  cardType: "event",
  color: ["black"],
  rarity: "C",
  setId: "ST38",
  cost: 1,
  traits: ["The Seven Warlords of the Sea", "Baroque Works"],
  effect:
    '[Main] You may rest 1 of your DON!! cards: Add up to 1 card with a type including "Baroque Works" from your trash to your hand.\n[Counter] If you have 10 or more cards in your trash, up to 1 of your Leader or Character cards gains +4000 power during this battle.',
  effects: {
    effects: [
      {
        trigger: "main",
        optional: true,
        costs: [{ cost: "restDon", amount: 1 }],
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "self",
              zones: ["trash"],
              count: { amount: 1, upTo: true },
              filters: [{ filter: "trait", value: "Baroque Works", match: "includes" }],
            },
          },
        ],
      },
      {
        trigger: "counter",
        conditions: [
          { condition: "zoneCount", player: "self", zone: "trash", comparison: "gte", value: 10 },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: { amount: 1, upTo: true },
            },
            value: 4000,
            duration: "thisBattle",
          },
        ],
      },
    ],
  },
  i18n: st38DoYouRealizeWhoIAm016I18n,
};

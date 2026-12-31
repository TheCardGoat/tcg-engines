import type { EventCard } from "@tcg/op-types";
import { op18BusterCall117I18n } from "./op18-117-buster-call.i18n.ts";

export const op18BusterCall117: EventCard = {
  id: "OP18-117",
  canonicalId: "OP18-117",
  slug: "buster-call/op18-117",
  name: "Buster Call",
  printings: [
    {
      id: "OP18-117",
      artId: "OP18-117",
      setCode: "OP18",
      collectorNumber: "117",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP18-117.png",
    },
  ],
  cardType: "event",
  color: ["yellow"],
  rarity: "R",
  setId: "OP18",
  cost: 10,
  traits: ["Navy", "CP9"],
  effect:
    "[Main] You may trash all of your Life cards: If your Leader is [Spandam], trash all Characters and play up to a total of 5 {Vice Admiral} type Character cards with different card names from your deck or trash. Then, shuffle your deck.",
  effects: {
    effects: [
      {
        trigger: "main",
        optional: true,
        costs: [{ cost: "trashLife", amount: "all" }],
        postCostConditions: [{ condition: "leaderName", name: "Spandam" }],
        actions: [
          {
            action: "trashFromField",
            target: { player: "both", zones: ["character"], count: { amount: "all" } },
          },
          {
            action: "play",
            source: { player: "self", zone: ["deck", "trash"] },
            count: { amount: 5, upTo: true },
            differentNames: true,
            filters: [
              { filter: "trait", value: "Vice Admiral", match: "exact" },
              { filter: "cardCategory", value: "character" },
            ],
          },
          { action: "shuffleDeck", player: "self" },
        ],
      },
    ],
  },
  i18n: op18BusterCall117I18n,
};

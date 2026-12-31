import type { CharacterCard } from "@tcg/op-types";
import { op12ZephyrNavy046I18n } from "./op12-046-zephyr-navy.i18n.ts";

export const op12ZephyrNavy046: CharacterCard = {
  id: "OP12-046",
  canonicalId: "OP12-046",
  slug: "zephyr-navy/op12-046",
  name: "Zephyr(Navy)",
  printings: [
    {
      id: "OP12-046",
      artId: "OP12-046",
      setCode: "OP12",
      collectorNumber: "046",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-046_HVRUPMF.jpg",
    },
    {
      id: "OP12-046_r1",
      artId: "OP12-046_r1",
      setCode: "OP12",
      collectorNumber: "046",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-046_r1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "OP12",
  cost: 5,
  power: 5000,
  counter: 2000,
  traits: ["FILM", "Navy"],
  attribute: "strike",
  effect:
    "[On Play] Trash 2 cards from your hand.\n[Activate: Main] You may trash this Character: Return up to 1 Character with a cost of 5 or less to the owner's hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "trashFromHand",
            player: "self",
            amount: 2,
          },
        ],
      },
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "trashThisCard",
          },
        ],
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "any",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 5,
                },
              ],
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op12ZephyrNavy046I18n,
};

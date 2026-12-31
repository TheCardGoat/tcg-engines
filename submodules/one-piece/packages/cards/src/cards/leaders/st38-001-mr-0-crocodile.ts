import type { LeaderCard } from "@tcg/op-types";
import { st38Mr0Crocodile001I18n } from "./st38-001-mr-0-crocodile.i18n.ts";

export const st38Mr0Crocodile001: LeaderCard = {
  id: "ST38-001",
  canonicalId: "ST38-001",
  slug: "mr-0-crocodile/st38-001",
  name: "Mr.0(Crocodile)",
  printings: [
    {
      id: "ST38-001",
      artId: "ST38-001",
      setCode: "ST38",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-001.png",
    },
    {
      id: "ST38-001_p1",
      artId: "ST38-001_p1",
      setCode: "ST38",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-001_p1.png",
    },
  ],
  cardType: "leader",
  color: ["blue", "black"],
  rarity: "L",
  setId: "ST38",
  power: 5000,
  life: 4,
  traits: ["The Seven Warlords of the Sea", "Baroque Works"],
  attribute: "special",
  effect:
    '[When Attacking] You may trash 1 card from your hand: Draw 1 card.\n[Activate: Main] [Once Per Turn] You may K.O. 1 of your Characters with a type including "Baroque Works" and a base cost of 3 or more: Draw 1 card.',
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        costs: [{ cost: "trashFromHand", amount: 1 }],
        actions: [{ action: "draw", player: "self", amount: 1 }],
        optional: true,
      },
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "koCharacter",
            amount: 1,
            filters: [
              { filter: "trait", value: "Baroque Works", match: "includes" },
              { filter: "baseCost", comparison: "gte", value: 3 },
            ],
          },
        ],
        actions: [{ action: "draw", player: "self", amount: 1 }],
        optional: true,
        oncePerTurn: true,
      },
    ],
  },
  i18n: st38Mr0Crocodile001I18n,
};

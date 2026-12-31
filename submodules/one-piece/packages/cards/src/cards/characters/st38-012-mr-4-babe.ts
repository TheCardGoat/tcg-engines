import type { CharacterCard } from "@tcg/op-types";
import { st38Mr4Babe012I18n } from "./st38-012-mr-4-babe.i18n.ts";

export const st38Mr4Babe012: CharacterCard = {
  id: "ST38-012",
  canonicalId: "ST38-012",
  slug: "mr-4-babe/st38-012",
  name: "Mr.4(Babe)",
  printings: [
    {
      id: "ST38-012",
      artId: "ST38-012",
      setCode: "ST38",
      collectorNumber: "012",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-012.png",
    },
    {
      id: "ST38-012_p1",
      artId: "ST38-012_p1",
      setCode: "ST38",
      collectorNumber: "012",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-012_p1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "C",
  setId: "ST38",
  cost: 5,
  power: 6000,
  counter: 1000,
  traits: ["Baroque Works"],
  attribute: "strike",
  effect:
    '[Activate: Main] [Once Per Turn] You may place 2 cards with a type including "Baroque Works" from your trash at the bottom of your deck in any order: This Character gains +2000 power until the end of your opponent\'s next End Phase.',
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "returnTrashToDeck",
            amount: 2,
            position: "bottom",
            filters: [
              {
                filter: "trait",
                value: "Baroque Works",
                match: "includes",
              },
            ],
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            value: 2000,
            duration: "untilEndOfOpponentNextEndPhase",
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
  },
  i18n: st38Mr4Babe012I18n,
};

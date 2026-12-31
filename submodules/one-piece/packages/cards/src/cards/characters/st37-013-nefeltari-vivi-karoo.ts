import type { CharacterCard } from "@tcg/op-types";
import { st37NefeltariViviKaroo013I18n } from "./st37-013-nefeltari-vivi-karoo.i18n.ts";

export const st37NefeltariViviKaroo013: CharacterCard = {
  id: "ST37-013",
  canonicalId: "ST37-013",
  slug: "nefeltari-vivi-karoo/st37-013",
  name: "Nefeltari Vivi & Karoo",
  printings: [
    {
      id: "ST37-013",
      artId: "ST37-013",
      setCode: "ST37",
      collectorNumber: "013",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-013.png",
    },
    {
      id: "ST37-013_p1",
      artId: "ST37-013_p1",
      setCode: "ST37",
      collectorNumber: "013",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-013_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "SR",
  setId: "ST37",
  cost: 3,
  power: 0,
  counter: 1000,
  traits: ["Animal", "Alabasta"],
  attribute: ["slash", "strike"],
  effect:
    "[On K.O.] Play up to 1 Character card with a cost of 5 or less from your hand.\n[Activate: Main] [Once Per Turn] You may trash 1 card from your hand: Give up to 1 rested DON!! card to your Leader or 1 of your Characters. Then, if your opponent has 5 or more cards in their hand, your opponent trashes 1 card from their hand.",
  effects: {
    effects: [
      {
        trigger: "onKo",
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand",
            },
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
              {
                filter: "cardCategory",
                value: "character",
              },
            ],
          },
        ],
      },
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
              },
            },
            count: {
              amount: 1,
              upTo: true,
            },
            donState: "rested",
          },
          {
            action: "trashFromHand",
            player: "opponent",
            amount: 1,
            condition: {
              condition: "handCount",
              player: "opponent",
              comparison: "gte",
              value: 5,
            },
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
  },
  i18n: st37NefeltariViviKaroo013I18n,
};

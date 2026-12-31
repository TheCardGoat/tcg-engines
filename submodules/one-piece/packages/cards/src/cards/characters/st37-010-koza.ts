import type { CharacterCard } from "@tcg/op-types";
import { st37Koza010I18n } from "./st37-010-koza.i18n.ts";

export const st37Koza010: CharacterCard = {
  id: "ST37-010",
  canonicalId: "ST37-010",
  slug: "koza/st37-010",
  name: "Koza",
  printings: [
    {
      id: "ST37-010",
      artId: "ST37-010",
      setCode: "ST37",
      collectorNumber: "010",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-010.png",
    },
    {
      id: "ST37-010_p1",
      artId: "ST37-010_p1",
      setCode: "ST37",
      collectorNumber: "010",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-010_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST37",
  cost: 2,
  power: 3000,
  counter: 1000,
  traits: ["Alabasta"],
  attribute: "slash",
  effect:
    "[On Play] Draw 1 card and trash 1 card from your hand.\n[On K.O.] Your opponent trashes 1 card from their hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1,
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1,
          },
        ],
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "trashFromHand",
            player: "opponent",
            amount: 1,
          },
        ],
      },
    ],
  },
  i18n: st37Koza010I18n,
};

import type { CharacterCard } from "@tcg/op-types";
import { pMrPrince162I18n } from "./p-162-mr-prince.i18n.ts";

export const pMrPrince162: CharacterCard = {
  id: "P-162",
  canonicalId: "P-162",
  slug: "mr-prince/p-162",
  name: "Mr.Prince",
  printings: [
    {
      id: "P-162",
      artId: "P-162",
      setCode: "P",
      collectorNumber: "162",
      rarity: "P",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/P-162.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "P",
  setId: "P",
  cost: 1,
  power: 2000,
  counter: 2000,
  alternateNames: ["Sanji"],
  traits: ["Alabasta", "Straw Hat Crew"],
  attribute: "strike",
  effect:
    "Also treat this card's name as [Sanji] according to the rules.\n[On Play] Look at 5 cards from the top of your deck; reveal up to 1 {Alabasta} type card, add it to your hand and place the rest at the bottom of your deck in any order. Then, trash 1 card from your hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "search",
            lookCount: 5,
            source: { player: "self", zone: "deck" },
            revealCount: { amount: 1, upTo: true },
            revealFilters: [{ filter: "trait", value: "Alabasta", match: "exact" }],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
          { action: "trashFromHand", player: "self", amount: 1 },
        ],
      },
    ],
  },
  i18n: pMrPrince162I18n,
};

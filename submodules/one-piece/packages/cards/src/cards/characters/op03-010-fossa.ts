import type { CharacterCard } from "@tcg/op-types";
import { op03Fossa010I18n } from "./op03-010-fossa.i18n.ts";

export const op03Fossa010: CharacterCard = {
  id: "OP03-010",
  canonicalId: "OP03-010",
  slug: "fossa/op03-010",
  name: "Fossa",
  printings: [
    {
      id: "OP03-010",
      artId: "OP03-010",
      setCode: "OP03",
      collectorNumber: "010",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-010.jpg",
    },
    {
      id: "OP03-010_r1",
      artId: "OP03-010_r1",
      setCode: "OP03",
      collectorNumber: "010",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-010_r1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "C",
  setId: "OP03",
  cost: 2,
  power: 2000,
  counter: 1000,
  traits: ["Whitebeard Pirates"],
  attribute: "slash",
  effect:
    "[Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.)",
  effects: {
    keywords: ["blocker"],
  },
  i18n: op03Fossa010I18n,
};

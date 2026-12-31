// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/death-trooper.ts";

export const swuDeathTrooper = {
  title: "Death Trooper",
  cost: 3,
  hp: 3,
  power: 3,
  text: "When Played: Deal 2 damage to a friendly ground unit and 2 damage to an enemy ground unit.",
  unique: false,
  id: "9336505300",
  rarity: "special",
  aspects: ["villainy", "vigilance"],
  traits: ["imperial", "trooper"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "SHD",
    number: 30,
  },
  setCodes: [
    {
      set: "SHD",
      number: 30,
    },
  ],
  internalName: "death-trooper",
  cardType: "unit",
  canonicalId: "death-trooper",
  slug: "death-trooper",
  name: "Death Trooper",
  printings: [
    {
      id: "SHD_030",
      artId: "5491",
      setCode: "SHD",
      collectorNumber: "30",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//0201030_EN_Death_Trooper_98d048e0e7.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuDeathTrooper;

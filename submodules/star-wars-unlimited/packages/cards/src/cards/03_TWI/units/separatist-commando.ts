// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/separatist-commando.ts";

export const swuSeparatistCommando = {
  title: "Separatist Commando",
  cost: 2,
  hp: 3,
  power: 2,
  text: "While you control another Separatist unit, this unit gains Raid 2. (It gets +2/+0 while attacking.)",
  unique: false,
  id: "5027991609",
  rarity: "special",
  aspects: ["cunning", "villainy"],
  traits: ["separatist", "droid", "trooper"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "TWI",
    number: 180,
  },
  setCodes: [
    {
      set: "TWI",
      number: 180,
    },
  ],
  internalName: "separatist-commando",
  cardType: "unit",
  canonicalId: "separatist-commando",
  slug: "separatist-commando",
  name: "Separatist Commando",
  printings: [
    {
      id: "TWI_180",
      artId: "14010",
      setCode: "TWI",
      collectorNumber: "180",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//0301180_EN_Separatist_Commando_4dabefc04b.png",
    },
    {
      id: "6694933654",
      artId: "14010",
      setCode: "TWI",
      collectorNumber: "7",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0302007_EN_Separatist_Commando_3abda8a873.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuSeparatistCommando;

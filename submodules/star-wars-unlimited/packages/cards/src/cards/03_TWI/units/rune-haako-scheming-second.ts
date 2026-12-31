// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/units/rune-haako-scheming-second.ts";

export const swuRuneHaakoSchemingSecond = {
  title: "Rune Haako",
  subtitle: "Scheming Second",
  cost: 2,
  hp: 2,
  power: 3,
  text: "When Played: If a friendly unit was defeated this phase, you may give a unit –1/–1 for this phase.",
  unique: true,
  id: "5333016146",
  rarity: "uncommon",
  aspects: ["vigilance", "villainy"],
  traits: ["separatist", "official"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "TWI",
    number: 31,
  },
  setCodes: [
    {
      set: "TWI",
      number: 31,
    },
  ],
  internalName: "rune-haako#scheming-second",
  cardType: "unit",
  canonicalId: "rune-haako#scheming-second",
  slug: "rune-haako-scheming-second",
  name: "Rune Haako",
  printings: [
    {
      id: "TWI_031",
      artId: "14356",
      setCode: "TWI",
      collectorNumber: "31",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0301031_EN_Rune_Haako_0daf23d03e.png",
    },
    {
      id: "0386229569",
      artId: "14356",
      setCode: "TWI",
      collectorNumber: "31",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0331031_EN_Rune_Haako_68c61b465f.png",
    },
    {
      id: "0548011123",
      artId: "14356",
      setCode: "TWI",
      collectorNumber: "304",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0332304_EN_Rune_Haako_8d05df153b.png",
    },
    {
      id: "6138812599",
      artId: "14356",
      setCode: "TWI",
      collectorNumber: "304",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0302304_EN_Rune_Haako_b41e05f4eb.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "When Played: If a friendly unit was defeated this phase, you may give a unit –1/–1 for this phase.",
  ]),
} satisfies SwuUnitCard;

export default swuRuneHaakoSchemingSecond;

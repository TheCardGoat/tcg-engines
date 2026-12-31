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
  rules:
    "If Death Trooper is the only friendly unit in play, it must be chosen by its “When Played” ability.\n",
  id: "6458912354",
  rarity: "common",
  aspects: ["villainy", "vigilance"],
  traits: ["imperial", "trooper"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "SOR",
    number: 33,
  },
  setCodes: [
    {
      set: "SOR",
      number: 33,
    },
    {
      set: "SHD",
      number: 30,
    },
    {
      set: "SEC",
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
      id: "SOR_033",
      artId: "313",
      setCode: "SOR",
      collectorNumber: "33",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_033_Death_Trooper_7505586c94.png",
    },
    {
      id: "2020537185",
      artId: "313",
      setCode: "SOR",
      collectorNumber: "14",
      rarity: "rare",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0135014_EN_Death_Trooper_OP_Foil_31a4f47119.png",
    },
    {
      id: "7422038464",
      artId: "313",
      setCode: "SOR",
      collectorNumber: "14",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//SWOP_0103_014_Death_Trooper_OP_d82f0cf321.png",
    },
    {
      id: "5003106115",
      artId: "313",
      setCode: "SOR",
      collectorNumber: "33",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0131033en_Death_Trooper_Foil_2fe15b93f3.png",
    },
    {
      id: "3001136558",
      artId: "313",
      setCode: "SOR",
      collectorNumber: "299",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//SWH_01_299_Death_Trooper_HYP_acc8f64fae.png",
    },
    {
      id: "8786287672",
      artId: "313",
      setCode: "SOR",
      collectorNumber: "299",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0132299en_Death_Trooper_HYP_Foil_8819099c21.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuDeathTrooper;

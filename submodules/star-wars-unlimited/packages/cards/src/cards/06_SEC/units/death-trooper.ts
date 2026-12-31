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
  id: "7965404100",
  rarity: "common",
  aspects: ["vigilance", "villainy"],
  traits: ["imperial", "trooper"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "SEC",
    number: 30,
  },
  setCodes: [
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
      id: "SEC_030",
      artId: "39525",
      setCode: "SEC",
      collectorNumber: "30",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//06010030_EN_Death_Trooper_194970ccb0.png",
    },
    {
      id: "5212069931",
      artId: "39525",
      setCode: "SEC",
      collectorNumber: "294",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//06020294_EN_Death_Trooper_d874ffeefd.png",
    },
    {
      id: "1112790219",
      artId: "39525",
      setCode: "SEC",
      collectorNumber: "540",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//06310540_EN_Death_Trooper_133ed76069.png",
    },
    {
      id: "9144725437",
      artId: "39525",
      setCode: "SEC",
      collectorNumber: "786",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//06320786_EN_Death_Trooper_2d9f5dbdd2.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuDeathTrooper;

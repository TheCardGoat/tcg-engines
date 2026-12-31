// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/insurgent-saboteurs.ts";

export const swuInsurgentSaboteurs = {
  title: "Insurgent Saboteurs",
  cost: 6,
  hp: 5,
  power: 6,
  text: "Saboteur (When this unit attacks, ignore Sentinel and defeat the defender's Shields.)\nOn Attack: You may defeat an upgrade.",
  unique: false,
  id: "3310100725",
  rarity: "common",
  aspects: ["aggression"],
  traits: ["rebel", "trooper"],
  arena: "ground",
  keywords: ["saboteur"],
  types: ["unit"],
  setId: {
    set: "JTL",
    number: 168,
  },
  setCodes: [
    {
      set: "JTL",
      number: 168,
    },
  ],
  internalName: "insurgent-saboteurs",
  cardType: "unit",
  canonicalId: "insurgent-saboteurs",
  slug: "insurgent-saboteurs",
  name: "Insurgent Saboteurs",
  printings: [
    {
      id: "JTL_168",
      artId: "20311",
      setCode: "JTL",
      collectorNumber: "168",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04010168_EN_Insurgent_Saboteurs_93dcf07595.png",
    },
    {
      id: "7497717187",
      artId: "20311",
      setCode: "JTL",
      collectorNumber: "430",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04020430_EN_Insurgent_Saboteurs_269bbb8d9d.png",
    },
    {
      id: "6839337052",
      artId: "20311",
      setCode: "JTL",
      collectorNumber: "666",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04310666_EN_Insurgent_Saboteurs_6a5a2a5545.png",
    },
    {
      id: "1911067366",
      artId: "20311",
      setCode: "JTL",
      collectorNumber: "902",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04320902_EN_Insurgent_Saboteurs_38dbde0915.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuInsurgentSaboteurs;

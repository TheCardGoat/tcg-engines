// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/general-veers-leading-the-assault.ts";

export const swuGeneralVeersLeadingTheAssault = {
  title: "General Veers",
  subtitle: "Leading the Assault",
  cost: 5,
  hp: 6,
  power: 3,
  text: "When Played: If you control a Vigilance unit, deal 2 damage to an enemy base and heal 2 damage from your base.",
  unique: true,
  id: "2867307776",
  rarity: "special",
  aspects: ["aggression", "villainy"],
  traits: ["imperial", "official"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "IBH",
    number: 88,
  },
  setCodes: [
    {
      set: "IBH",
      number: 88,
    },
  ],
  internalName: "general-veers#leading-the-assault",
  cardType: "unit",
  canonicalId: "general-veers#leading-the-assault",
  slug: "general-veers-leading-the-assault",
  name: "General Veers",
  printings: [
    {
      id: "IBH_088",
      artId: "39270",
      setCode: "IBH",
      collectorNumber: "88",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//I01010088_EN_General_Veers_5a5fe7acda.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuGeneralVeersLeadingTheAssault;

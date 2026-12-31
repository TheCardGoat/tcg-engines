// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/blizzard-one-veers-at-the-helm.ts";

export const swuBlizzardOneVeersAtTheHelm = {
  title: "Blizzard One",
  subtitle: "Veers at the Helm",
  cost: 7,
  hp: 7,
  power: 5,
  text: "When Played: You may defeat a non-leader ground unit with 3 or less remaining HP.",
  unique: true,
  id: "5480486728",
  rarity: "special",
  aspects: ["vigilance", "villainy"],
  traits: ["imperial", "vehicle", "walker"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "IBH",
    number: 99,
  },
  setCodes: [
    {
      set: "IBH",
      number: 99,
    },
  ],
  internalName: "blizzard-one#veers-at-the-helm",
  cardType: "unit",
  canonicalId: "blizzard-one#veers-at-the-helm",
  slug: "blizzard-one-veers-at-the-helm",
  name: "Blizzard One",
  printings: [
    {
      id: "IBH_099",
      artId: "39325",
      setCode: "IBH",
      collectorNumber: "99",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//I01010099_EN_Blizzard_One_3c6701f471.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuBlizzardOneVeersAtTheHelm;

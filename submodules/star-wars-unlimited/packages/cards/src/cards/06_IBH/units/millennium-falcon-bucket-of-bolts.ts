// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/millennium-falcon-bucket-of-bolts.ts";

export const swuMillenniumFalconBucketOfBolts = {
  title: "Millennium Falcon",
  subtitle: "Bucket of Bolts",
  cost: 7,
  hp: 6,
  power: 5,
  text: "When Played: If your base has more damage on it than an enemy base, ready this unit.",
  unique: true,
  id: "6270777752",
  rarity: "special",
  aspects: ["cunning", "heroism"],
  traits: ["rebel", "vehicle", "transport"],
  arena: "space",
  types: ["unit"],
  setId: {
    set: "IBH",
    number: 31,
  },
  setCodes: [
    {
      set: "IBH",
      number: 31,
    },
  ],
  internalName: "millennium-falcon#bucket-of-bolts",
  cardType: "unit",
  canonicalId: "millennium-falcon#bucket-of-bolts",
  slug: "millennium-falcon-bucket-of-bolts",
  name: "Millennium Falcon",
  printings: [
    {
      id: "IBH_031",
      artId: "38985",
      setCode: "IBH",
      collectorNumber: "31",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//I01010031_EN_Millennium_Falcon_1a4389054d.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuMillenniumFalconBucketOfBolts;

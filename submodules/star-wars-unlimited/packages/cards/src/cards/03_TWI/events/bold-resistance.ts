// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/bold-resistance.ts";

export const swuBoldResistance = {
  title: "Bold Resistance",
  cost: 3,
  text: "Choose up to 3 units that share the same Trait. Each of those units gets +2/+0 for this phase.",
  unique: false,
  id: "8022262805",
  rarity: "uncommon",
  aspects: ["aggression", "heroism"],
  traits: ["tactic"],
  types: ["event"],
  setId: {
    set: "TWI",
    number: 153,
  },
  setCodes: [
    {
      set: "TWI",
      number: 153,
    },
  ],
  internalName: "bold-resistance",
  cardType: "event",
  canonicalId: "bold-resistance",
  slug: "bold-resistance",
  name: "Bold Resistance",
  printings: [
    {
      id: "TWI_153",
      artId: "14946",
      setCode: "TWI",
      collectorNumber: "153",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0301153_EN_Bold_Resistance_661bf82075.png",
    },
    {
      id: "2775424067",
      artId: "14946",
      setCode: "TWI",
      collectorNumber: "153",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0331153_EN_Bold_Resistance_95d0e166f7.png",
    },
    {
      id: "1783588415",
      artId: "14946",
      setCode: "TWI",
      collectorNumber: "420",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0332420_EN_Bold_Resistance_4c831e67ea.png",
    },
    {
      id: "5913326349",
      artId: "14946",
      setCode: "TWI",
      collectorNumber: "420",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0302420_EN_Bold_Resistance_8e42d311bc.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuBoldResistance;

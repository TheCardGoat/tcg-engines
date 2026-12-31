// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/admiral-piett-in-command-now.ts";

export const swuAdmiralPiettInCommandNow = {
  title: "Admiral Piett",
  subtitle: "In Command Now",
  cost: 4,
  hp: 5,
  power: 2,
  text: "On Attack: If you control a Aggression unit, draw a card.",
  unique: true,
  id: "0274964861",
  rarity: "special",
  aspects: ["vigilance", "villainy"],
  traits: ["imperial", "official"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "IBH",
    number: 60,
  },
  setCodes: [
    {
      set: "IBH",
      number: 60,
    },
  ],
  internalName: "admiral-piett#in-command-now",
  cardType: "unit",
  canonicalId: "admiral-piett#in-command-now",
  slug: "admiral-piett-in-command-now",
  name: "Admiral Piett",
  printings: [
    {
      id: "IBH_060",
      artId: "39130",
      setCode: "IBH",
      collectorNumber: "60",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//I01010060_EN_Admiral_Piett_abdf198c20.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuAdmiralPiettInCommandNow;

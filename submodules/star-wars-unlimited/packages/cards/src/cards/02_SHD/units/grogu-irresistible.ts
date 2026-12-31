// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/units/grogu-irresistible.ts";

export const swuGroguIrresistible = {
  title: "Grogu",
  subtitle: "Irresistible",
  cost: 2,
  hp: 5,
  power: 0,
  text: "Action [exhaust]: Exhaust an enemy unit.",
  unique: true,
  id: "6536128825",
  rarity: "special",
  aspects: ["cunning", "heroism"],
  traits: ["force"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "SHD",
    number: 196,
  },
  setCodes: [
    {
      set: "SHD",
      number: 196,
    },
  ],
  internalName: "grogu#irresistible",
  cardType: "unit",
  canonicalId: "grogu#irresistible",
  slug: "grogu-irresistible",
  name: "Grogu",
  printings: [
    {
      id: "SHD_196",
      artId: "2762",
      setCode: "SHD",
      collectorNumber: "196",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//SWH_02_196_Grogu_3274825b0e.png",
    },
    {
      id: "3629570666",
      artId: "2762",
      setCode: "SHD",
      collectorNumber: "7",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0202007_EN_Grogu_f085f0c219.png",
    },
    {
      id: "7686635334",
      artId: "2762",
      setCode: "SHD",
      collectorNumber: "523",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//0205523_EN_Grogu_OP_91aa76cf0f.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, ["Action [exhaust]: Exhaust an enemy unit."]),
} satisfies SwuUnitCard;

export default swuGroguIrresistible;

// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/units/bib-fortuna-jabbas-majordomo.ts";

export const swuBibFortunaJabbasMajordomo = {
  title: "Bib Fortuna",
  subtitle: "Jabba's Majordomo",
  cost: 2,
  hp: 3,
  power: 1,
  text: "Shielded (When you play this unit, give him a Shield token.)\n\nAction [Exhaust]: Play an event from your hand. It costs [1 resource] less.",
  unique: true,
  id: "7870435409",
  rarity: "uncommon",
  aspects: ["cunning", "villainy"],
  traits: ["underworld", "twi'lek"],
  arena: "ground",
  keywords: ["shielded"],
  types: ["unit"],
  setId: {
    set: "SOR",
    number: 177,
  },
  setCodes: [
    {
      set: "SOR",
      number: 177,
    },
  ],
  internalName: "bib-fortuna#jabbas-majordomo",
  cardType: "unit",
  canonicalId: "bib-fortuna#jabbas-majordomo",
  slug: "bib-fortuna-jabbas-majordomo",
  name: "Bib Fortuna",
  printings: [
    {
      id: "SOR_177",
      artId: "1409",
      setCode: "SOR",
      collectorNumber: "177",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_177_Bib_Fortuna_a5a1c03260.png",
    },
    {
      id: "8756720337",
      artId: "1409",
      setCode: "SOR",
      collectorNumber: "177",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0131177en_Bib_Fortuna_Foil_4daad9f45c.png",
    },
    {
      id: "1081135873",
      artId: "1409",
      setCode: "SOR",
      collectorNumber: "440",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0132440en_Bib_Fortuna_HYP_Foil_e837f057aa.png",
    },
    {
      id: "9897730296",
      artId: "1409",
      setCode: "SOR",
      collectorNumber: "440",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//SWH_01_440_Bib_Fortuna_HYP_84eba9cdb9.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "Shielded",
    "Action [Exhaust]: Play an event from your hand. It costs [1 resource] less.",
  ]),
} satisfies SwuUnitCard;

export default swuBibFortunaJabbasMajordomo;

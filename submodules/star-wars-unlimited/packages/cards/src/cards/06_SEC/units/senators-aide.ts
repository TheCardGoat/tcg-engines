// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/senators-aide.ts";

export const swuSenatorsAide = {
  title: "Senator's Aide",
  cost: 1,
  hp: 3,
  power: 0,
  text: "While you have the initiative, this unit gets +2/+0.",
  unique: false,
  id: "4539059769",
  rarity: "common",
  aspects: ["command"],
  traits: ["republic", "official"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "SEC",
    number: 108,
  },
  setCodes: [
    {
      set: "SEC",
      number: 108,
    },
  ],
  internalName: "senators-aide",
  cardType: "unit",
  canonicalId: "senators-aide",
  slug: "senators-aide",
  name: "Senator's Aide",
  printings: [
    {
      id: "SEC_108",
      artId: "39915",
      setCode: "SEC",
      collectorNumber: "108",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//06010108_EN_Senator_s_Aide_fbeffda4ed.png",
    },
    {
      id: "1776662302",
      artId: "39915",
      setCode: "SEC",
      collectorNumber: "372",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//06020372_EN_Senator_s_Aide_e8bfc72183.png",
    },
    {
      id: "8431092442",
      artId: "39915",
      setCode: "SEC",
      collectorNumber: "618",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//06310618_EN_Senator_s_Aide_3fa0a2f83c.png",
    },
    {
      id: "0548659977",
      artId: "39915",
      setCode: "SEC",
      collectorNumber: "864",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//06320864_EN_Senator_s_Aide_b00753ce7c.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuSenatorsAide;

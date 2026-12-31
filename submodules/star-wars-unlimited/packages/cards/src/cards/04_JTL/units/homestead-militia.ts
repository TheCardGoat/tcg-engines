// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/units/homestead-militia.ts";

export const swuHomesteadMilitia = {
  title: "Homestead Militia",
  cost: 3,
  hp: 4,
  power: 3,
  text: "While you control 6 or more resources, this unit gains Sentinel. (Units in this arena can't attack your non-Sentinel units or your base.)",
  unique: false,
  id: "4726288488",
  rarity: "common",
  aspects: ["command"],
  traits: ["fringe", "trooper"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "JTL",
    number: 113,
  },
  setCodes: [
    {
      set: "JTL",
      number: 113,
    },
  ],
  internalName: "homestead-militia",
  cardType: "unit",
  canonicalId: "homestead-militia",
  slug: "homestead-militia",
  name: "Homestead Militia",
  printings: [
    {
      id: "JTL_113",
      artId: "20036",
      setCode: "JTL",
      collectorNumber: "113",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04010113_EN_Homestead_Militia_7157250853.png",
    },
    {
      id: "4372905298",
      artId: "20036",
      setCode: "JTL",
      collectorNumber: "375",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04020375_EN_Homestead_Militia_23a77c086c.png",
    },
    {
      id: "5077244386",
      artId: "20036",
      setCode: "JTL",
      collectorNumber: "611",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04310611_EN_Homestead_Militia_551d99aea9.png",
    },
    {
      id: "6241918060",
      artId: "20036",
      setCode: "JTL",
      collectorNumber: "847",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04320847_EN_Homestead_Militia_fcabcf50b9.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "While you control 6 or more resources, this unit gains Sentinel. (Units in this arena can't attack your non-Sentinel units or your base.)",
  ]),
} satisfies SwuUnitCard;

export default swuHomesteadMilitia;

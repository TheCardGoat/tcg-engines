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
  id: "3138552659",
  rarity: "common",
  aspects: ["command"],
  traits: ["fringe", "trooper"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "SOR",
    number: 113,
  },
  setCodes: [
    {
      set: "SOR",
      number: 113,
    },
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
      id: "SOR_113",
      artId: "346",
      setCode: "SOR",
      collectorNumber: "113",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_113_Homestead_Militia_cc7d656a70.png",
    },
    {
      id: "1193051933",
      artId: "346",
      setCode: "SOR",
      collectorNumber: "113",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0131113en_Homestead_Militia_Foil_e6f1441883.png",
    },
    {
      id: "2589127962",
      artId: "346",
      setCode: "SOR",
      collectorNumber: "377",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0132377en_Homestead_Militia_HYP_Foil_4b336cc3da.png",
    },
    {
      id: "7729020518",
      artId: "346",
      setCode: "SOR",
      collectorNumber: "377",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//SWH_01_377_Homestead_Militia_HYP_3b48505f25.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "While you control 6 or more resources, this unit gains Sentinel. (Units in this arena can't attack your non-Sentinel units or your base.)",
  ]),
} satisfies SwuUnitCard;

export default swuHomesteadMilitia;

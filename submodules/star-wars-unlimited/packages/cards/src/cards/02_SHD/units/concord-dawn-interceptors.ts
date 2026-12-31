// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/concord-dawn-interceptors.ts";

export const swuConcordDawnInterceptors = {
  title: "Concord Dawn Interceptors",
  cost: 3,
  hp: 4,
  power: 1,
  text: "Sentinel (Units in this arena can't attack your non-Sentinel units or your base.)\nThis unit gets +2/+0 while defending.",
  unique: false,
  id: "7486516061",
  rarity: "uncommon",
  aspects: ["heroism", "vigilance"],
  traits: ["mandalorian", "vehicle", "fighter"],
  arena: "space",
  keywords: ["sentinel"],
  types: ["unit"],
  setId: {
    set: "SHD",
    number: 42,
  },
  setCodes: [
    {
      set: "SHD",
      number: 42,
    },
  ],
  internalName: "concord-dawn-interceptors",
  cardType: "unit",
  canonicalId: "concord-dawn-interceptors",
  slug: "concord-dawn-interceptors",
  name: "Concord Dawn Interceptors",
  printings: [
    {
      id: "SHD_042",
      artId: "5546",
      setCode: "SHD",
      collectorNumber: "42",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0201042_EN_Concord_Dawn_Interceptors_e84d54f0d6.png",
    },
    {
      id: "0713623808",
      artId: "5546",
      setCode: "SHD",
      collectorNumber: "42",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0231042_EN_Concord_Dawn_Interceptors_6ea3faeaf8.png",
    },
    {
      id: "8550050762",
      artId: "5546",
      setCode: "SHD",
      collectorNumber: "318",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0202318_EN_Concord_Dawn_Interceptors_b1ec44bff8.png",
    },
    {
      id: "9278077835",
      artId: "5546",
      setCode: "SHD",
      collectorNumber: "318",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0232318_EN_Concord_Dawn_Interceptors_23a7da769c.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuConcordDawnInterceptors;

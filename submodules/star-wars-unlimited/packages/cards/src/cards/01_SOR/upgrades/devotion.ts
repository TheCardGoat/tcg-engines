// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUpgradeCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_HMW/upgrades/devotion.ts";

export const swuDevotion = {
  title: "Devotion",
  cost: 2,
  text: "Attached unit gains Restore 2. (When this unit attacks, heal 2 damage from its controller's base.)",
  unique: false,
  upgradePower: 1,
  upgradeHp: 1,
  id: "8788948272",
  rarity: "uncommon",
  aspects: ["vigilance"],
  traits: ["innate"],
  types: ["upgrade"],
  setId: {
    set: "SOR",
    number: 70,
  },
  setCodes: [
    {
      set: "SOR",
      number: 70,
    },
  ],
  internalName: "devotion",
  cardType: "upgrade",
  canonicalId: "devotion",
  slug: "devotion",
  name: "Devotion",
  printings: [
    {
      id: "SOR_070",
      artId: "935",
      setCode: "SOR",
      collectorNumber: "70",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_070_Devotion_4fcdd3e166.png",
    },
    {
      id: "7820745612",
      artId: "935",
      setCode: "SOR",
      collectorNumber: "70",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0131070en_Devotion_Foil_d74162734b.png",
    },
    {
      id: "5517248411",
      artId: "935",
      setCode: "SOR",
      collectorNumber: "335",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0132335en_Devotion_HYP_Foil_bfa0c37d50.png",
    },
    {
      id: "6803807033",
      artId: "935",
      setCode: "SOR",
      collectorNumber: "335",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//SWH_01_335_Devotion_HYP_f4ffcd3d6f.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "Attached unit gains Restore 2. (When this unit attacks, heal 2 damage from its controller's base.)",
  ]),
} satisfies SwuUpgradeCard;

export default swuDevotion;

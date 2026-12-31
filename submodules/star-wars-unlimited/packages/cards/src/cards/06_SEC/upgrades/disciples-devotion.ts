// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUpgradeCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/upgrades/disciples-devotion.ts";

export const swuDisciplesDevotion = {
  title: "Disciples' Devotion",
  cost: 3,
  text: "While attached unit is exhausted, it gains Sentinel. (Enemy units in this arena must attack a Sentinel when they attack you.)",
  unique: false,
  upgradePower: 1,
  upgradeHp: 3,
  id: "0217687208",
  rarity: "uncommon",
  aspects: ["vigilance"],
  traits: ["innate"],
  types: ["upgrade"],
  setId: {
    set: "SEC",
    number: 71,
  },
  setCodes: [
    {
      set: "SEC",
      number: 71,
    },
  ],
  internalName: "disciples-devotion",
  cardType: "upgrade",
  canonicalId: "disciples-devotion",
  slug: "disciples-devotion",
  name: "Disciples' Devotion",
  printings: [
    {
      id: "SEC_071",
      artId: "39730",
      setCode: "SEC",
      collectorNumber: "71",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//06010071_EN_Disciples_Devotion_fefb5247ff.png",
    },
    {
      id: "3896605949",
      artId: "39730",
      setCode: "SEC",
      collectorNumber: "335",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//06020335_EN_Disciples_Devotion_a384eda182.png",
    },
    {
      id: "5768709084",
      artId: "39730",
      setCode: "SEC",
      collectorNumber: "581",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//06310581_EN_Disciples_Devotion_b21a6ad0aa.png",
    },
    {
      id: "8733371048",
      artId: "39730",
      setCode: "SEC",
      collectorNumber: "827",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//06320827_EN_Disciples_Devotion_c336302279.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUpgradeCard;

export default swuDisciplesDevotion;

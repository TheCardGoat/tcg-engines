// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/hk87-assassin-droid.ts";

export const swuHk87AssassinDroid = {
  title: "HK-87 Assassin Droid",
  cost: 5,
  hp: 4,
  power: 4,
  text: "When Defeated: Deal 2 damage to each ground unit.",
  unique: false,
  rules:
    'All damage dealt by HK-87 Assassin Droid\'s "When Defeated" ability is dealt simultaneously.\n',
  id: "9160311421",
  rarity: "uncommon",
  aspects: ["villainy"],
  traits: ["imperial", "droid"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "LOF",
    number: 235,
  },
  setCodes: [
    {
      set: "LOF",
      number: 235,
    },
  ],
  internalName: "hk87-assassin-droid",
  cardType: "unit",
  canonicalId: "hk87-assassin-droid",
  slug: "hk87-assassin-droid",
  name: "HK-87 Assassin Droid",
  printings: [
    {
      id: "LOF_235",
      artId: "28199",
      setCode: "LOF",
      collectorNumber: "235",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//05010235_EN_HK_87_Assassin_Droid_405a918906.png",
    },
    {
      id: "3125918184",
      artId: "28199",
      setCode: "LOF",
      collectorNumber: "499",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//05020499_EN_HK_87_Assassin_Droid_b7b977c674.png",
    },
    {
      id: "0697837543",
      artId: "28199",
      setCode: "LOF",
      collectorNumber: "737",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//05310737_EN_HK_87_Assassin_Droid_7e3526870c.png",
    },
    {
      id: "7600443594",
      artId: "28199",
      setCode: "LOF",
      collectorNumber: "975",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//05320975_EN_HK_87_Assassin_Droid_b863fafdbb.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuHk87AssassinDroid;

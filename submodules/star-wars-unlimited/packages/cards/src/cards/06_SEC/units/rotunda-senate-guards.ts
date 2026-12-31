// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/rotunda-senate-guards.ts";

export const swuRotundaSenateGuards = {
  title: "Rotunda Senate Guards",
  cost: 4,
  hp: 5,
  power: 4,
  text: "While this unit is undamaged, it gains Sentinel. (Enemy units in this arena must attack a Sentinel when they attack you.)",
  unique: false,
  id: "9206238000",
  rarity: "common",
  aspects: ["vigilance"],
  traits: ["republic", "trooper"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "SEC",
    number: 63,
  },
  setCodes: [
    {
      set: "SEC",
      number: 63,
    },
  ],
  internalName: "rotunda-senate-guards",
  cardType: "unit",
  canonicalId: "rotunda-senate-guards",
  slug: "rotunda-senate-guards",
  name: "Rotunda Senate Guards",
  printings: [
    {
      id: "SEC_063",
      artId: "39690",
      setCode: "SEC",
      collectorNumber: "63",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//06010063_EN_Rotunda_Senate_Guards_1a85319570.png",
    },
    {
      id: "2484246176",
      artId: "39690",
      setCode: "SEC",
      collectorNumber: "327",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//06020327_EN_Rotunda_Senate_Guards_f960c989a6.png",
    },
    {
      id: "1560066582",
      artId: "39690",
      setCode: "SEC",
      collectorNumber: "572",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//06310573_EN_Rotunda_Senate_Guards_0fc83230c3.png",
    },
    {
      id: "0914275593",
      artId: "39690",
      setCode: "SEC",
      collectorNumber: "818",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//06320819_EN_Rotunda_Senate_Guards_bd90924bf8.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuRotundaSenateGuards;

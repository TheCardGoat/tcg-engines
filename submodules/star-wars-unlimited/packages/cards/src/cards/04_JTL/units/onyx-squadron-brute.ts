// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/onyx-squadron-brute.ts";

export const swuOnyxSquadronBrute = {
  title: "Onyx Squadron Brute",
  cost: 2,
  hp: 3,
  power: 2,
  text: "When Defeated: Heal 2 damage from a base.",
  unique: false,
  id: "1164297413",
  rarity: "common",
  aspects: ["vigilance", "villainy"],
  traits: ["imperial", "vehicle", "fighter"],
  arena: "space",
  types: ["unit"],
  setId: {
    set: "JTL",
    number: 33,
  },
  setCodes: [
    {
      set: "JTL",
      number: 33,
    },
  ],
  internalName: "onyx-squadron-brute",
  cardType: "unit",
  canonicalId: "onyx-squadron-brute",
  slug: "onyx-squadron-brute",
  name: "Onyx Squadron Brute",
  printings: [
    {
      id: "JTL_033",
      artId: "19636",
      setCode: "JTL",
      collectorNumber: "33",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04010033_EN_Onyx_Squadron_Brute_add4af291f.png",
    },
    {
      id: "0833191405",
      artId: "19636",
      setCode: "JTL",
      collectorNumber: "295",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04020295_EN_Onyx_Squadron_Brute_d4d7a8f179.png",
    },
    {
      id: "3953651327",
      artId: "19636",
      setCode: "JTL",
      collectorNumber: "531",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04310531_EN_Onyx_Squadron_Brute_46907eb2db.png",
    },
    {
      id: "6236040315",
      artId: "19636",
      setCode: "JTL",
      collectorNumber: "767",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04320767_EN_Onyx_Squadron_Brute_70a8535d3b.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuOnyxSquadronBrute;

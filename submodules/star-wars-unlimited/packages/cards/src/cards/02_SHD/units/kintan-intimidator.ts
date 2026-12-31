// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/units/kintan-intimidator.ts";

export const swuKintanIntimidator = {
  title: "Kintan Intimidator",
  cost: 1,
  hp: 4,
  power: 1,
  text: "On Attack: Exhaust the defender.",
  unique: false,
  id: "9725921907",
  rarity: "common",
  aspects: ["cunning", "villainy"],
  traits: ["underworld"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "SHD",
    number: 183,
  },
  setCodes: [
    {
      set: "SHD",
      number: 183,
    },
  ],
  internalName: "kintan-intimidator",
  cardType: "unit",
  canonicalId: "kintan-intimidator",
  slug: "kintan-intimidator",
  name: "Kintan Intimidator",
  printings: [
    {
      id: "SHD_183",
      artId: "6216",
      setCode: "SHD",
      collectorNumber: "183",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0201183_EN_Kintan_Intimidator_c9252cb414.png",
    },
    {
      id: "6715505198",
      artId: "6216",
      setCode: "SHD",
      collectorNumber: "183",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0231183_EN_Kintan_Intimidator_bcb46ed1b4.png",
    },
    {
      id: "2120809139",
      artId: "6216",
      setCode: "SHD",
      collectorNumber: "452",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0202452_EN_Kintan_Intimidator_7108a4a5f6.png",
    },
    {
      id: "9202597860",
      artId: "6216",
      setCode: "SHD",
      collectorNumber: "452",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0232452_EN_Kintan_Intimidator_0eaba6e6ff.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, ["On Attack: Exhaust the defender."]),
} satisfies SwuUnitCard;

export default swuKintanIntimidator;

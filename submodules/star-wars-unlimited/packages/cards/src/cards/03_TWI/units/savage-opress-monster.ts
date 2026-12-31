// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/units/savage-opress-monster.ts";

export const swuSavageOpressMonster = {
  title: "Savage Opress",
  subtitle: "Monster",
  cost: 7,
  hp: 7,
  power: 7,
  text: "When Played: If you control fewer units (including this one) than an opponent, ready this unit.",
  unique: true,
  id: "8540765053",
  rarity: "uncommon",
  aspects: ["aggression", "villainy"],
  traits: ["force", "night", "underworld"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "TWI",
    number: 137,
  },
  setCodes: [
    {
      set: "TWI",
      number: 137,
    },
  ],
  internalName: "savage-opress#monster",
  cardType: "unit",
  canonicalId: "savage-opress#monster",
  slug: "savage-opress-monster",
  name: "Savage Opress",
  printings: [
    {
      id: "TWI_137",
      artId: "14871",
      setCode: "TWI",
      collectorNumber: "137",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0301137_EN_Savage_Opress_1289f85c2c.png",
    },
    {
      id: "0723442413",
      artId: "14871",
      setCode: "TWI",
      collectorNumber: "1",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0361001a_EN_Savage_Opress_f8e94624a9.png",
    },
    {
      id: "4372015825",
      artId: "14871",
      setCode: "TWI",
      collectorNumber: "1",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0360001a_EN_Savage_Opress_ccabb13ea9.png",
    },
    {
      id: "0181091005",
      artId: "14871",
      setCode: "TWI",
      collectorNumber: "137",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0331137_EN_Savage_Opress_07aa3e734d.png",
    },
    {
      id: "6685981829",
      artId: "14871",
      setCode: "TWI",
      collectorNumber: "405",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0332405_EN_Savage_Opress_1ccc1ff6a4.png",
    },
    {
      id: "9494955319",
      artId: "14871",
      setCode: "TWI",
      collectorNumber: "405",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0302405_EN_Savage_Opress_87c2240254.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "When Played: If you control fewer units (including this one) than an opponent, ready this unit.",
  ]),
} satisfies SwuUnitCard;

export default swuSavageOpressMonster;

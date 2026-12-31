// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/jedi-knight.ts";

export const swuJediKnight = {
  title: "Jedi Knight",
  cost: 3,
  hp: 3,
  power: 3,
  text: "When Played: If you have the initiative, deal 2 damage to an enemy ground unit.",
  unique: false,
  id: "5737712611",
  rarity: "common",
  aspects: ["aggression", "heroism"],
  traits: ["force", "jedi"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "LOF",
    number: 145,
  },
  setCodes: [
    {
      set: "LOF",
      number: 145,
    },
  ],
  internalName: "jedi-knight",
  cardType: "unit",
  canonicalId: "jedi-knight",
  slug: "jedi-knight",
  name: "Jedi Knight",
  printings: [
    {
      id: "LOF_145",
      artId: "27749",
      setCode: "LOF",
      collectorNumber: "145",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05010145_EN_Jedi_Knight_c09a8a5424.png",
    },
    {
      id: "8830501291",
      artId: "27749",
      setCode: "LOF",
      collectorNumber: "409",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05020409_EN_Jedi_Knight_2dc50a4ef6.png",
    },
    {
      id: "9196975553",
      artId: "27749",
      setCode: "LOF",
      collectorNumber: "647",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05310647_EN_Jedi_Knight_e3da8a3839.png",
    },
    {
      id: "1093689386",
      artId: "27749",
      setCode: "LOF",
      collectorNumber: "885",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05320885_EN_Jedi_Knight_5e23a04284.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuJediKnight;

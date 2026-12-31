// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/captain-phasma-on-my-command.ts";

export const swuCaptainPhasmaOnMyCommand = {
  title: "Captain Phasma",
  subtitle: "On My Command",
  cost: 5,
  hp: 6,
  power: 5,
  text: "When Played/On Attack: You may give another First Order unit +2/+2 for this phase.",
  unique: true,
  id: "3427170256",
  rarity: "uncommon",
  aspects: ["command", "villainy"],
  traits: ["first order", "trooper"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "JTL",
    number: 88,
  },
  setCodes: [
    {
      set: "JTL",
      number: 88,
    },
  ],
  internalName: "captain-phasma#on-my-command",
  cardType: "unit",
  canonicalId: "captain-phasma#on-my-command",
  slug: "captain-phasma-on-my-command",
  name: "Captain Phasma",
  printings: [
    {
      id: "JTL_088",
      artId: "19911",
      setCode: "JTL",
      collectorNumber: "88",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04010088_EN_Captain_Phasma_d214f17f5a.png",
    },
    {
      id: "4836502884",
      artId: "19911",
      setCode: "JTL",
      collectorNumber: "350",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04020350_EN_Captain_Phasma_c18acc2c65.png",
    },
    {
      id: "4996193153",
      artId: "19911",
      setCode: "JTL",
      collectorNumber: "586",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04310586_EN_Captain_Phasma_ea41e5c3ff.png",
    },
    {
      id: "3717277819",
      artId: "19911",
      setCode: "JTL",
      collectorNumber: "822",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04320822_EN_Captain_Phasma_bd6941ef2c.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuCaptainPhasmaOnMyCommand;

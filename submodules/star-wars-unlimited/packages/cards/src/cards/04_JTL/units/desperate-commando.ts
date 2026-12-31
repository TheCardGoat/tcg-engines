// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/units/desperate-commando.ts";

export const swuDesperateCommando = {
  title: "Desperate Commando",
  cost: 2,
  hp: 2,
  power: 2,
  text: "When Defeated: You may give a unit –1/–1 for this phase.",
  unique: false,
  id: "1397553238",
  rarity: "common",
  aspects: ["vigilance"],
  traits: ["resistance", "trooper"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "JTL",
    number: 60,
  },
  setCodes: [
    {
      set: "JTL",
      number: 60,
    },
  ],
  internalName: "desperate-commando",
  cardType: "unit",
  canonicalId: "desperate-commando",
  slug: "desperate-commando",
  name: "Desperate Commando",
  printings: [
    {
      id: "JTL_060",
      artId: "19771",
      setCode: "JTL",
      collectorNumber: "60",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04010060_EN_Desperate_Commando_098a47774c.png",
    },
    {
      id: "2125938643",
      artId: "19771",
      setCode: "JTL",
      collectorNumber: "322",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04020322_EN_Desperate_Commando_9522db7bf1.png",
    },
    {
      id: "1767176836",
      artId: "19771",
      setCode: "JTL",
      collectorNumber: "558",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04310558_EN_Desperate_Commando_2047593920.png",
    },
    {
      id: "2234886038",
      artId: "19771",
      setCode: "JTL",
      collectorNumber: "794",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04320794_EN_Desperate_Commando_43f6d3adb0.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "When Defeated: You may give a unit –1/–1 for this phase.",
  ]),
} satisfies SwuUnitCard;

export default swuDesperateCommando;

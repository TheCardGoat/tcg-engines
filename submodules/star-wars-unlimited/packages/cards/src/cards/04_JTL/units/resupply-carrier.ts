// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/units/resupply-carrier.ts";

export const swuResupplyCarrier = {
  title: "Resupply Carrier",
  cost: 6,
  hp: 5,
  power: 4,
  text: "When Played: You may put the top card of your deck into play as a resource.",
  unique: false,
  rules: "A card put into play as a resource enters play exhausted.\n",
  id: "0926549684",
  rarity: "common",
  aspects: ["command"],
  traits: ["imperial", "vehicle", "capital ship"],
  arena: "space",
  types: ["unit"],
  setId: {
    set: "JTL",
    number: 119,
  },
  setCodes: [
    {
      set: "JTL",
      number: 119,
    },
  ],
  internalName: "resupply-carrier",
  cardType: "unit",
  canonicalId: "resupply-carrier",
  slug: "resupply-carrier",
  name: "Resupply Carrier",
  printings: [
    {
      id: "JTL_119",
      artId: "20066",
      setCode: "JTL",
      collectorNumber: "119",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04010119_EN_Resupply_Carrier_f85cbd16af.png",
    },
    {
      id: "0332752614",
      artId: "20066",
      setCode: "JTL",
      collectorNumber: "381",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04020381_EN_Resupply_Carrier_68367947e9.png",
    },
    {
      id: "8293056362",
      artId: "20066",
      setCode: "JTL",
      collectorNumber: "617",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04310617_EN_Resupply_Carrier_4c475b409e.png",
    },
    {
      id: "3782376876",
      artId: "20066",
      setCode: "JTL",
      collectorNumber: "853",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04320853_EN_Resupply_Carrier_7778b9679a.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "When Played: You may put the top card of your deck into play as a resource.",
  ]),
} satisfies SwuUnitCard;

export default swuResupplyCarrier;

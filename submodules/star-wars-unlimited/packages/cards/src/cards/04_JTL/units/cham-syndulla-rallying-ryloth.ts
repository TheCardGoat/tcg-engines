// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/units/cham-syndulla-rallying-ryloth.ts";

export const swuChamSyndullaRallyingRyloth = {
  title: "Cham Syndulla",
  subtitle: "Rallying Ryloth",
  cost: 4,
  hp: 4,
  power: 5,
  text: "When Played: If an opponent controls more resources than you, you may put the top card of your deck into play as a resource.",
  unique: true,
  rules: "A card put into play as a resource enters play exhausted.\n",
  id: "4019449999",
  rarity: "uncommon",
  aspects: ["aggression"],
  traits: ["rebel", "twi'lek"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "JTL",
    number: 164,
  },
  setCodes: [
    {
      set: "JTL",
      number: 164,
    },
  ],
  internalName: "cham-syndulla#rallying-ryloth",
  cardType: "unit",
  canonicalId: "cham-syndulla#rallying-ryloth",
  slug: "cham-syndulla-rallying-ryloth",
  name: "Cham Syndulla",
  printings: [
    {
      id: "JTL_164",
      artId: "20291",
      setCode: "JTL",
      collectorNumber: "164",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04010164_EN_Cham_Syndulla_19169bf575.png",
    },
    {
      id: "8174156254",
      artId: "20291",
      setCode: "JTL",
      collectorNumber: "426",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04020426_EN_Cham_Syndulla_4603b37908.png",
    },
    {
      id: "4705257110",
      artId: "20291",
      setCode: "JTL",
      collectorNumber: "662",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04310662_EN_Cham_Syndulla_e3e43b2022.png",
    },
    {
      id: "0340053435",
      artId: "20291",
      setCode: "JTL",
      collectorNumber: "898",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04320898_EN_Cham_Syndulla_56a3897a98.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "When Played: If an opponent controls more resources than you, you may put the top card of your deck into play as a resource.",
  ]),
} satisfies SwuUnitCard;

export default swuChamSyndullaRallyingRyloth;

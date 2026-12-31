// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/c3po-protocol-droid.ts";

export const swuC3poProtocolDroid = {
  title: "C-3PO",
  subtitle: "Protocol Droid",
  cost: 2,
  hp: 4,
  power: 1,
  text: "When Played/On Attack: Choose a number, then look at the top card of your deck. If its cost is the chosen number, you may reveal and draw it. (Otherwise, leave it on top of your deck.)",
  unique: true,
  id: "8009713136",
  rarity: "special",
  aspects: ["heroism"],
  traits: ["rebel", "droid"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "SOR",
    number: 238,
  },
  setCodes: [
    {
      set: "SOR",
      number: 238,
    },
  ],
  internalName: "c3po#protocol-droid",
  cardType: "unit",
  canonicalId: "c3po#protocol-droid",
  slug: "c3po-protocol-droid",
  name: "C-3PO",
  printings: [
    {
      id: "SOR_238",
      artId: "382",
      setCode: "SOR",
      collectorNumber: "238",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_238_C3_P0_8c742a4f15.png",
    },
    {
      id: "4871422675",
      artId: "382",
      setCode: "SOR",
      collectorNumber: "9",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//SWOP_0103_009_C3_P0_OP_97f78737bc.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuC3poProtocolDroid;

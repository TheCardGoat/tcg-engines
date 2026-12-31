// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/r2d2-ignoring-protocol.ts";

export const swuR2d2IgnoringProtocol = {
  title: "R2-D2",
  subtitle: "Ignoring Protocol",
  cost: 1,
  hp: 4,
  power: 1,
  text: "When Played/On Attack: Look at the top card of your deck. You may put it on the bottom of your deck. (Otherwise, leave it on top of your deck.)",
  unique: true,
  id: "9568000754",
  rarity: "special",
  aspects: ["heroism"],
  traits: ["rebel", "droid"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "SOR",
    number: 236,
  },
  setCodes: [
    {
      set: "SOR",
      number: 236,
    },
  ],
  internalName: "r2d2#ignoring-protocol",
  cardType: "unit",
  canonicalId: "r2d2#ignoring-protocol",
  slug: "r2d2-ignoring-protocol",
  name: "R2-D2",
  printings: [
    {
      id: "SOR_236",
      artId: "180",
      setCode: "SOR",
      collectorNumber: "236",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_236_R2_D2_e5e4f768fa.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuR2d2IgnoringProtocol;

// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/events/i-am-your-father.ts";

export const swuIAmYourFather = {
  title: "I Am Your Father",
  cost: 3,
  text: 'Deal 7 damage to an enemy unit unless its controller says "no." If they do, draw 3 cards.',
  unique: false,
  rules:
    "You must choose a unit before your opponent chooses whether to say “no.”\nYour opponent may opt to use another method instead of saying “no” as long as they clearly indicate which option they are choosing.\n",
  id: "0523973552",
  rarity: "special",
  aspects: ["villainy"],
  traits: ["gambit"],
  types: ["event"],
  setId: {
    set: "SOR",
    number: 233,
  },
  setCodes: [
    {
      set: "SOR",
      number: 233,
    },
  ],
  internalName: "i-am-your-father",
  cardType: "event",
  canonicalId: "i-am-your-father",
  slug: "i-am-your-father",
  name: "I Am Your Father",
  printings: [
    {
      id: "SOR_233",
      artId: "170",
      setCode: "SOR",
      collectorNumber: "233",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_233_I_Am_Your_Father_5e53c2d02c.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    'Deal 7 damage to an enemy unit unless its controller says "no." If they do, draw 3 cards.',
  ]),
} satisfies SwuEventCard;

export default swuIAmYourFather;

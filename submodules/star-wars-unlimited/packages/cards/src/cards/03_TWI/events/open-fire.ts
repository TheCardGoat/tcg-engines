// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/open-fire.ts";

export const swuOpenFire = {
  title: "Open Fire",
  cost: 3,
  text: "Deal 4 damage to a unit.",
  unique: false,
  id: "5807228000",
  rarity: "special",
  aspects: ["aggression"],
  traits: ["tactic"],
  types: ["event"],
  setId: {
    set: "TWI",
    number: 174,
  },
  setCodes: [
    {
      set: "TWI",
      number: 174,
    },
  ],
  internalName: "open-fire",
  cardType: "event",
  canonicalId: "open-fire",
  slug: "open-fire",
  name: "Open Fire",
  printings: [
    {
      id: "TWI_174",
      artId: "15051",
      setCode: "TWI",
      collectorNumber: "174",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//0301174_EN_Open_Fire_85d17761d9.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuOpenFire;

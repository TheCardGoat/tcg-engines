// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/open-fire.ts";

export const swuOpenFire = {
  title: "Open Fire",
  cost: 3,
  text: "Deal 4 damage to a unit.",
  unique: false,
  id: "8148673131",
  rarity: "common",
  aspects: ["aggression"],
  traits: ["tactic"],
  types: ["event"],
  setId: {
    set: "SOR",
    number: 172,
  },
  setCodes: [
    {
      set: "SOR",
      number: 172,
    },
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
      id: "SOR_172",
      artId: "260",
      setCode: "SOR",
      collectorNumber: "172",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_172_Open_Fire_e69912844c.png",
    },
    {
      id: "0650036907",
      artId: "260",
      setCode: "SOR",
      collectorNumber: "172",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0131172en_Open_Fire_Foil_6ee47aedbe.png",
    },
    {
      id: "9075274749",
      artId: "260",
      setCode: "SOR",
      collectorNumber: "435",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0132435en_Open_Fire_HYP_Foil_396e7ab097.png",
    },
    {
      id: "4717353445",
      artId: "swu-db:4717353445",
      setCode: "SOR",
      collectorNumber: "435",
      rarity: "common",
      imageUrl: "https://cdn.swu-db.com/images/cards/SOR/435.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuOpenFire;

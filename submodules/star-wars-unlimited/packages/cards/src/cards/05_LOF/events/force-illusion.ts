// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/force-illusion.ts";

export const swuForceIllusion = {
  title: "Force Illusion",
  cost: 2,
  text: "Exhaust an enemy unit. A friendly unit gains Sentinel for this phase.",
  unique: false,
  id: "1906860379",
  rarity: "uncommon",
  aspects: ["cunning"],
  traits: ["force", "trick"],
  types: ["event"],
  setId: {
    set: "LOF",
    number: 223,
  },
  setCodes: [
    {
      set: "LOF",
      number: 223,
    },
  ],
  internalName: "force-illusion",
  cardType: "event",
  canonicalId: "force-illusion",
  slug: "force-illusion",
  name: "Force Illusion",
  printings: [
    {
      id: "LOF_223",
      artId: "28139",
      setCode: "LOF",
      collectorNumber: "223",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//05010223_EN_Force_Illusion_1984d4b45b.png",
    },
    {
      id: "2326922316",
      artId: "28139",
      setCode: "LOF",
      collectorNumber: "487",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//05020487_EN_Force_Illusion_548c2de05b.png",
    },
    {
      id: "4322281216",
      artId: "28139",
      setCode: "LOF",
      collectorNumber: "725",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//05310725_EN_Force_Illusion_6c49bb2ecd.png",
    },
    {
      id: "3305752718",
      artId: "28139",
      setCode: "LOF",
      collectorNumber: "963",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//05320963_EN_Force_Illusion_ea14291eff.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuForceIllusion;

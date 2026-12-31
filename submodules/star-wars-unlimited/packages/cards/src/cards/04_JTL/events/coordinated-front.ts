// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/coordinated-front.ts";

export const swuCoordinatedFront = {
  title: "Coordinated Front",
  cost: 2,
  text: "You may give a ground unit +2/+2 for this phase.\nYou may give a space unit +2/+2 for this phase.",
  unique: false,
  id: "9595202461",
  rarity: "common",
  aspects: ["heroism"],
  traits: ["plan"],
  types: ["event"],
  setId: {
    set: "JTL",
    number: 253,
  },
  setCodes: [
    {
      set: "JTL",
      number: 253,
    },
  ],
  internalName: "coordinated-front",
  cardType: "event",
  canonicalId: "coordinated-front",
  slug: "coordinated-front",
  name: "Coordinated Front",
  printings: [
    {
      id: "JTL_253",
      artId: "20736",
      setCode: "JTL",
      collectorNumber: "253",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04010253_EN_Coordinated_Front_5042a7ac7c.png",
    },
    {
      id: "3780716629",
      artId: "20736",
      setCode: "JTL",
      collectorNumber: "515",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04020515_EN_Coordinated_Front_ee37656a6e.png",
    },
    {
      id: "6603681080",
      artId: "20736",
      setCode: "JTL",
      collectorNumber: "751",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04310751_EN_Coordinated_Front_275f28c456.png",
    },
    {
      id: "8157616636",
      artId: "20736",
      setCode: "JTL",
      collectorNumber: "987",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04320987_EN_Coordinated_Front_875bb27ee1.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuCoordinatedFront;

// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/moment-of-peace.ts";

export const swuMomentOfPeace = {
  title: "Moment of Peace",
  cost: 1,
  text: "Give a Shield token to a unit.",
  unique: false,
  id: "8981523525",
  rarity: "common",
  aspects: ["vigilance"],
  traits: ["innate"],
  types: ["event"],
  setId: {
    set: "SOR",
    number: 73,
  },
  setCodes: [
    {
      set: "SOR",
      number: 73,
    },
  ],
  internalName: "moment-of-peace",
  cardType: "event",
  canonicalId: "moment-of-peace",
  slug: "moment-of-peace",
  name: "Moment of Peace",
  printings: [
    {
      id: "SOR_073",
      artId: "936",
      setCode: "SOR",
      collectorNumber: "73",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_073_Moment_Of_Peace_ddba7c56ea.png",
    },
    {
      id: "3025680020",
      artId: "936",
      setCode: "SOR",
      collectorNumber: "73",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0131073en_Moment_Of_Peace_Foil_a214ef3942.png",
    },
    {
      id: "1643794115",
      artId: "936",
      setCode: "SOR",
      collectorNumber: "338",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0132338en_Moment_Of_Peace_HYP_Foil_11e32181b3.png",
    },
    {
      id: "3866754880",
      artId: "936",
      setCode: "SOR",
      collectorNumber: "338",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//SWH_01_338_Moment_Of_Peace_HYP_5e19ca09ed.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuMomentOfPeace;

// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/moment-of-glory.ts";

export const swuMomentOfGlory = {
  title: "Moment of Glory",
  cost: 3,
  text: "Give a unit +4/+4 for this phase.",
  unique: false,
  id: "1701265931",
  rarity: "common",
  aspects: ["command"],
  traits: ["tactic"],
  types: ["event"],
  setId: {
    set: "SHD",
    number: 130,
  },
  setCodes: [
    {
      set: "SHD",
      number: 130,
    },
  ],
  internalName: "moment-of-glory",
  cardType: "event",
  canonicalId: "moment-of-glory",
  slug: "moment-of-glory",
  name: "Moment of Glory",
  printings: [
    {
      id: "SHD_130",
      artId: "5956",
      setCode: "SHD",
      collectorNumber: "130",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0201130_EN_Moment_of_Glory_78ddef08cb.png",
    },
    {
      id: "0408945206",
      artId: "5956",
      setCode: "SHD",
      collectorNumber: "130",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0231130_EN_Moment_of_Glory_cda78d655e.png",
    },
    {
      id: "5684861339",
      artId: "5956",
      setCode: "SHD",
      collectorNumber: "399",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0202399_EN_Moment_of_Glory_ce2f588981.png",
    },
    {
      id: "7495344212",
      artId: "5956",
      setCode: "SHD",
      collectorNumber: "399",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//0232399_EN_Moment_of_Glory_771c113646.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuMomentOfGlory;

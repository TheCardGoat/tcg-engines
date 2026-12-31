// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/apology-accepted.ts";

export const swuApologyAccepted = {
  title: "Apology Accepted",
  cost: 1,
  text: "Defeat a friendly unit. You may give 2 Experience tokens to a unit.",
  unique: false,
  id: "9283378702",
  rarity: "uncommon",
  aspects: ["command", "villainy"],
  traits: ["tactic"],
  types: ["event"],
  setId: {
    set: "JTL",
    number: 91,
  },
  setCodes: [
    {
      set: "JTL",
      number: 91,
    },
  ],
  internalName: "apology-accepted",
  cardType: "event",
  canonicalId: "apology-accepted",
  slug: "apology-accepted",
  name: "Apology Accepted",
  printings: [
    {
      id: "JTL_091",
      artId: "19926",
      setCode: "JTL",
      collectorNumber: "91",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04010091_EN_Apology_Accepted_f02acec3a4.png",
    },
    {
      id: "3529297426",
      artId: "19926",
      setCode: "JTL",
      collectorNumber: "353",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04020353_EN_Apology_Accepted_fc33fcde94.png",
    },
    {
      id: "7745627083",
      artId: "19926",
      setCode: "JTL",
      collectorNumber: "589",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04310589_EN_Apology_Accepted_9f21e77c53.png",
    },
    {
      id: "3945909736",
      artId: "19926",
      setCode: "JTL",
      collectorNumber: "825",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04320825_EN_Apology_Accepted_6910dd6f56.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuApologyAccepted;

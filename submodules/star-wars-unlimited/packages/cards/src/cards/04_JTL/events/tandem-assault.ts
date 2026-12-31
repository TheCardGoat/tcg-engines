// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/tandem-assault.ts";

export const swuTandemAssault = {
  title: "Tandem Assault",
  cost: 1,
  text: "Attack with a space unit. If you do, attack with a ground unit, and that ground unit gets +2/+0 for this attack.",
  unique: false,
  rules:
    "If you play Tandem Assault, you must attack with a space unit, if able. If you do, you must attack with a ground unit, if able. Units must be ready in order to attack.\nFully resolve the first attack, including all triggers, before beginning the second attack.\n",
  id: "4334684518",
  rarity: "common",
  aspects: ["command"],
  traits: ["tactic"],
  types: ["event"],
  setId: {
    set: "JTL",
    number: 124,
  },
  setCodes: [
    {
      set: "JTL",
      number: 124,
    },
  ],
  internalName: "tandem-assault",
  cardType: "event",
  canonicalId: "tandem-assault",
  slug: "tandem-assault",
  name: "Tandem Assault",
  printings: [
    {
      id: "JTL_124",
      artId: "20091",
      setCode: "JTL",
      collectorNumber: "124",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04010124_EN_Tandem_Assault_8059f14950.png",
    },
    {
      id: "3514260250",
      artId: "20091",
      setCode: "JTL",
      collectorNumber: "386",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04020386_EN_Tandem_Assault_81ad749fac.png",
    },
    {
      id: "8895030762",
      artId: "20091",
      setCode: "JTL",
      collectorNumber: "622",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04310622_EN_Tandem_Assault_60913eb497.png",
    },
    {
      id: "4358013292",
      artId: "20091",
      setCode: "JTL",
      collectorNumber: "858",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//04320858_EN_Tandem_Assault_76e23faaaf.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuTandemAssault;

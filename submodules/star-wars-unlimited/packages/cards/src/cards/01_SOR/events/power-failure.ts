// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/power-failure.ts";

export const swuPowerFailure = {
  title: "Power Failure",
  cost: 2,
  text: "Defeat any number of upgrades on a unit.",
  unique: false,
  id: "4323691274",
  rarity: "uncommon",
  aspects: ["aggression"],
  traits: ["tactic"],
  types: ["event"],
  setId: {
    set: "SOR",
    number: 170,
  },
  setCodes: [
    {
      set: "SOR",
      number: 170,
    },
  ],
  internalName: "power-failure",
  cardType: "event",
  canonicalId: "power-failure",
  slug: "power-failure",
  name: "Power Failure",
  printings: [
    {
      id: "SOR_170",
      artId: "955",
      setCode: "SOR",
      collectorNumber: "170",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_170_Power_Failure_724950e0c3.png",
    },
    {
      id: "7396645429",
      artId: "955",
      setCode: "SOR",
      collectorNumber: "170",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0131170en_Power_Failure_Foil_c5f7f59fb9.png",
    },
    {
      id: "6924338737",
      artId: "955",
      setCode: "SOR",
      collectorNumber: "433",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0132433en_Power_Failure_HYP_Foil_36c0ce73e9.png",
    },
    {
      id: "7879429056",
      artId: "955",
      setCode: "SOR",
      collectorNumber: "433",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//SWH_01_433_Power_Failure_HYP_9a42569a83.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuPowerFailure;

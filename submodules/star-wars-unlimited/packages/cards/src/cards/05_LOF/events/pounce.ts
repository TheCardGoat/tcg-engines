// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_HMW/events/pounce.ts";

export const swuPounce = {
  title: "Pounce",
  cost: 2,
  text: "Attack with a Creature unit. It gets +4/+0 for this attack.",
  unique: false,
  rules:
    "If you play Pounce, you must attack with a Creature unit, if able. Units must be ready in order to attack.\n",
  id: "3591040205",
  rarity: "common",
  aspects: ["cunning"],
  traits: ["trick"],
  types: ["event"],
  setId: {
    set: "LOF",
    number: 224,
  },
  setCodes: [
    {
      set: "LOF",
      number: 224,
    },
  ],
  internalName: "pounce",
  cardType: "event",
  canonicalId: "pounce",
  slug: "pounce",
  name: "Pounce",
  printings: [
    {
      id: "LOF_224",
      artId: "28144",
      setCode: "LOF",
      collectorNumber: "224",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05010224_EN_Pounce_f2f8b703d9.png",
    },
    {
      id: "2637816057",
      artId: "28144",
      setCode: "LOF",
      collectorNumber: "488",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05020488_EN_Pounce_aadb59b482.png",
    },
    {
      id: "1406581827",
      artId: "28144",
      setCode: "LOF",
      collectorNumber: "726",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05310726_EN_Pounce_5820b02fa7.png",
    },
    {
      id: "7803714611",
      artId: "28144",
      setCode: "LOF",
      collectorNumber: "964",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05320964_EN_Pounce_4969de264e.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuPounce;

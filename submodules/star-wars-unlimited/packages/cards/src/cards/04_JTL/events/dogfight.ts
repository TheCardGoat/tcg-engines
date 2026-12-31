// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/dogfight.ts";

export const swuDogfight = {
  title: "Dogfight",
  cost: 1,
  text: "Attack with a unit, even if it's exhausted. That unit can't attack bases for this attack.",
  unique: false,
  rules:
    "If you play Dogfight, you must attack with a unit, if able.\nUnits that can’t attack bases can still damage bases through other abilities, like Overwhelm.\n",
  id: "3436482269",
  rarity: "uncommon",
  aspects: ["command"],
  traits: ["tactic"],
  types: ["event"],
  setId: {
    set: "JTL",
    number: 123,
  },
  setCodes: [
    {
      set: "JTL",
      number: 123,
    },
  ],
  internalName: "dogfight",
  cardType: "event",
  canonicalId: "dogfight",
  slug: "dogfight",
  name: "Dogfight",
  printings: [
    {
      id: "JTL_123",
      artId: "20086",
      setCode: "JTL",
      collectorNumber: "123",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04010123_EN_Dogfight_574f118dea.png",
    },
    {
      id: "0584973587",
      artId: "20086",
      setCode: "JTL",
      collectorNumber: "385",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04020385_EN_Dogfight_593b742452.png",
    },
    {
      id: "2620382778",
      artId: "20086",
      setCode: "JTL",
      collectorNumber: "621",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04310621_EN_Dogfight_e7af9268a6.png",
    },
    {
      id: "5612721442",
      artId: "20086",
      setCode: "JTL",
      collectorNumber: "857",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//04320857_EN_Dogfight_36fa9d6735.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuDogfight;

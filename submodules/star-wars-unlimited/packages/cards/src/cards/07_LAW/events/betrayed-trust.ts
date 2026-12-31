// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/betrayed-trust.ts";

export const swuBetrayedTrust = {
  title: "Betrayed Trust",
  cost: 2,
  text: "Choose an enemy unit. For this phase, that unit can't deal combat damage.",
  unique: false,
  rules:
    "“Combat damage” is only the damage dealt during the “deal combat damage” step of an attack.\n",
  id: "7069221067",
  rarity: "uncommon",
  aspects: ["vigilance"],
  traits: ["trick"],
  types: ["event"],
  setId: {
    set: "LAW",
    number: 130,
  },
  setCodes: [
    {
      set: "LAW",
      number: 130,
    },
  ],
  internalName: "betrayed-trust",
  cardType: "event",
  canonicalId: "betrayed-trust",
  slug: "betrayed-trust",
  name: "Betrayed Trust",
  printings: [
    {
      id: "LAW_130",
      artId: "46702",
      setCode: "LAW",
      collectorNumber: "130",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//07010130_EN_Betrayed_Trust_724ef87c94.png",
    },
    {
      id: "5288631277",
      artId: "46702",
      setCode: "LAW",
      collectorNumber: "394",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//07020394_EN_Betrayed_Trust_83e1edf84d.png",
    },
    {
      id: "9796576690",
      artId: "46702",
      setCode: "LAW",
      collectorNumber: "632",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//07320632_EN_Betrayed_Trust_690225f3f7.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuBetrayedTrust;

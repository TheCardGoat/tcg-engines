// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/events/lethal-crackdown.ts";

export const swuLethalCrackdown = {
  title: "Lethal Crackdown",
  cost: 4,
  text: "Defeat a non-leader unit. Deal damage to your base equal to that unit's power.",
  unique: false,
  rules: "Abilities that refer to a card's power include temporary modifiers.\n",
  id: "1389085256",
  rarity: "uncommon",
  aspects: ["vigilance", "villainy"],
  traits: ["tactic"],
  types: ["event"],
  setId: {
    set: "TWI",
    number: 41,
  },
  setCodes: [
    {
      set: "TWI",
      number: 41,
    },
  ],
  internalName: "lethal-crackdown",
  cardType: "event",
  canonicalId: "lethal-crackdown",
  slug: "lethal-crackdown",
  name: "Lethal Crackdown",
  printings: [
    {
      id: "TWI_041",
      artId: "14406",
      setCode: "TWI",
      collectorNumber: "41",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0301041_EN_Lethal_Crackdown_a9d8b0440d.png",
    },
    {
      id: "0997401958",
      artId: "14406",
      setCode: "TWI",
      collectorNumber: "41",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0331041_EN_Lethal_Crackdown_40c4413341.png",
    },
    {
      id: "1386079986",
      artId: "14406",
      setCode: "TWI",
      collectorNumber: "314",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0332314_EN_Lethal_Crackdown_71a0ca2bfa.png",
    },
    {
      id: "5521755340",
      artId: "14406",
      setCode: "TWI",
      collectorNumber: "314",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0302314_EN_Lethal_Crackdown_47c53e37b7.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuEventCard;

export default swuLethalCrackdown;

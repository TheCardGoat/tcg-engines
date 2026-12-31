// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/luke-skywalker-do-you-read-me.ts";

export const swuLukeSkywalkerDoYouReadMe = {
  title: "Luke Skywalker",
  subtitle: "Do You Read Me?",
  cost: 7,
  hp: 6,
  power: 6,
  text: "Restore 2 (When this unit attacks, heal 2 damage from your base.)\nWhen Played: You may deal 3 damage to a ground unit.",
  unique: true,
  id: "1174196426",
  rarity: "special",
  aspects: ["command", "heroism"],
  traits: ["force", "rebel"],
  arena: "ground",
  keywords: ["restore"],
  types: ["unit"],
  setId: {
    set: "IBH",
    number: 20,
  },
  setCodes: [
    {
      set: "IBH",
      number: 20,
    },
  ],
  internalName: "luke-skywalker#do-you-read-me",
  cardType: "unit",
  canonicalId: "luke-skywalker#do-you-read-me",
  slug: "luke-skywalker-do-you-read-me",
  name: "Luke Skywalker",
  printings: [
    {
      id: "IBH_020",
      artId: "38930",
      setCode: "IBH",
      collectorNumber: "20",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//I01010020_EN_Luke_Skywalker_8eb3a065f1.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuLukeSkywalkerDoYouReadMe;

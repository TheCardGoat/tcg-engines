// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/jtype-nubian-starship.ts";

export const swuJtypeNubianStarship = {
  title: "J-Type Nubian Starship",
  cost: 3,
  hp: 4,
  power: 2,
  text: "When Played: Draw a card.\nWhen Defeated: Discard a card from your hand.",
  unique: false,
  id: "7074896971",
  rarity: "common",
  aspects: ["cunning", "heroism"],
  traits: ["naboo", "vehicle", "transport"],
  arena: "space",
  types: ["unit"],
  setId: {
    set: "LOF",
    number: 194,
  },
  setCodes: [
    {
      set: "LOF",
      number: 194,
    },
  ],
  internalName: "jtype-nubian-starship",
  cardType: "unit",
  canonicalId: "jtype-nubian-starship",
  slug: "jtype-nubian-starship",
  name: "J-Type Nubian Starship",
  printings: [
    {
      id: "LOF_194",
      artId: "27994",
      setCode: "LOF",
      collectorNumber: "194",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//05010194_EN_J_Type_Nubian_Starship_2ab9b56bea.png",
    },
    {
      id: "7608090203",
      artId: "27994",
      setCode: "LOF",
      collectorNumber: "458",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//05020458_EN_J_Type_Nubian_Starship_fa1d8a20b0.png",
    },
    {
      id: "7424143174",
      artId: "27994",
      setCode: "LOF",
      collectorNumber: "696",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//05310696_EN_J_Type_Nubian_Starship_c12af5439a.png",
    },
    {
      id: "9408169099",
      artId: "27994",
      setCode: "LOF",
      collectorNumber: "934",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//05320934_EN_J_Type_Nubian_Starship_89b7314056.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuJtypeNubianStarship;

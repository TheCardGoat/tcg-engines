// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/medical-frigate.ts";

export const swuMedicalFrigate = {
  title: "Medical Frigate",
  cost: 4,
  hp: 6,
  power: 3,
  text: "On Attack: You may heal 2 damage from another unit.",
  unique: false,
  id: "6503652883",
  rarity: "common",
  aspects: ["heroism"],
  traits: ["republic", "vehicle", "capital ship"],
  arena: "space",
  types: ["unit"],
  setId: {
    set: "LOF",
    number: 250,
  },
  setCodes: [
    {
      set: "LOF",
      number: 250,
    },
  ],
  internalName: "medical-frigate",
  cardType: "unit",
  canonicalId: "medical-frigate",
  slug: "medical-frigate",
  name: "Medical Frigate",
  printings: [
    {
      id: "LOF_250",
      artId: "28274",
      setCode: "LOF",
      collectorNumber: "250",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05010250_EN_Medical_Frigate_4658472c80.png",
    },
    {
      id: "4618960309",
      artId: "28274",
      setCode: "LOF",
      collectorNumber: "514",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05020514_EN_Medical_Frigate_174fff83de.png",
    },
    {
      id: "3035484306",
      artId: "28274",
      setCode: "LOF",
      collectorNumber: "752",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05310752_EN_Medical_Frigate_b9dd457aad.png",
    },
    {
      id: "8290421643",
      artId: "28274",
      setCode: "LOF",
      collectorNumber: "990",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05320990_EN_Medical_Frigate_6cad2ebe2d.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuMedicalFrigate;

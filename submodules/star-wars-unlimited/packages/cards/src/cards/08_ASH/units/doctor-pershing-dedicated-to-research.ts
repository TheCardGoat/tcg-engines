// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuDoctorPershingDedicatedToResearch = {
  title: "Doctor Pershing",
  subtitle: "Dedicated to Research",
  cost: 2,
  hp: 4,
  power: 0,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nOn Attack: If this unit has 3 or more remaining HP, draw a card.",
  unique: true,
  id: "2812074334",
  rarity: "uncommon",
  aspects: ["vigilance"],
  traits: ["new republic"],
  arena: "ground",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 72,
  },
  setCodes: [
    {
      set: "ASH",
      number: 72,
    },
  ],
  internalName: "doctor-pershing#dedicated-to-research",
  cardType: "unit",
  canonicalId: "doctor-pershing#dedicated-to-research",
  slug: "doctor-pershing-dedicated-to-research",
  name: "Doctor Pershing",
  printings: [
    {
      id: "ASH_072",
      artId: "52042",
      setCode: "ASH",
      collectorNumber: "72",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//08010072_EN_Doctor_Pershing_839ae00aa9.png",
    },
    {
      id: "4584731339",
      artId: "swu-db:4584731339",
      setCode: "ASH",
      collectorNumber: "574",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/574.png",
    },
    {
      id: "4643702346",
      artId: "swu-db:4643702346",
      setCode: "ASH",
      collectorNumber: "336",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/336.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "On Attack: If this unit has 3 or more remaining HP, draw a card.",
      trigger: { event: "attack" },
      conditions: [{ type: "sourceStatus", remainingHpAtLeast: 3 }],
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
} satisfies SwuUnitCard;

export default swuDoctorPershingDedicatedToResearch;

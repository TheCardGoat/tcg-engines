// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuHaloNotAccordingToPlan = {
  title: "Halo",
  subtitle: "Not According to Plan",
  cost: 5,
  hp: 4,
  power: 4,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nWhen Attack Ends: If the defending unit was defeated, give a Shield token to this unit.",
  unique: true,
  id: "8632988996",
  rarity: "uncommon",
  aspects: ["cunning"],
  traits: ["underworld", "vehicle", "transport"],
  arena: "space",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 223,
  },
  setCodes: [
    {
      set: "ASH",
      number: 223,
    },
  ],
  internalName: "halo#not-according-to-plan",
  cardType: "unit",
  canonicalId: "halo#not-according-to-plan",
  slug: "halo-not-according-to-plan",
  name: "Halo",
  printings: [
    {
      id: "ASH_223",
      artId: "52794",
      setCode: "ASH",
      collectorNumber: "223",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//08010223_EN_Halo_f6523abcc7.png",
    },
    {
      id: "3520665064",
      artId: "swu-db:3520665064",
      setCode: "ASH",
      collectorNumber: "725",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/725.png",
    },
    {
      id: "9785638841",
      artId: "swu-db:9785638841",
      setCode: "ASH",
      collectorNumber: "487",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/487.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "When Attack Ends: If the defending unit was defeated, give a Shield token to this unit.",
      trigger: { event: "attackEnds" },
      conditions: [{ type: "defenderDefeated" }],
      effects: [{ type: "createToken", target: { type: "self" }, token: "shield" }],
    },
  ],
} satisfies SwuUnitCard;

export default swuHaloNotAccordingToPlan;

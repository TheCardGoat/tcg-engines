// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuLeiaOrganaVigilantForDanger = {
  title: "Leia Organa",
  subtitle: "Vigilant for Danger",
  cost: 3,
  hp: 4,
  power: 3,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nOn Attack: You may deal 1 damage to this unit. If you do, heal 2 damage from your base.",
  unique: true,
  id: "8288798287",
  rarity: "special",
  aspects: ["vigilance", "heroism"],
  traits: ["rebel", "official"],
  arena: "ground",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 59,
  },
  setCodes: [
    {
      set: "ASH",
      number: 59,
    },
  ],
  internalName: "leia-organa#vigilant-for-danger",
  cardType: "unit",
  canonicalId: "leia-organa#vigilant-for-danger",
  slug: "leia-organa-vigilant-for-danger",
  name: "Leia Organa",
  printings: [
    {
      id: "ASH_059",
      artId: "51977",
      setCode: "ASH",
      collectorNumber: "59",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//08010059_EN_Leia_Organa_a9b72bb39d.png",
    },
    {
      id: "1917002763",
      artId: "swu-db:1917002763",
      setCode: "ASH",
      collectorNumber: "323",
      rarity: "special",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/323.png",
    },
    {
      id: "2191918360",
      artId: "swu-db:2191918360",
      setCode: "ASH",
      collectorNumber: "819",
      rarity: "special",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/819.png",
    },
    {
      id: "3608056441",
      artId: "swu-db:3608056441",
      setCode: "ASH",
      collectorNumber: "913",
      rarity: "special",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/913.png",
    },
    {
      id: "5105414090",
      artId: "swu-db:5105414090",
      setCode: "ASH",
      collectorNumber: "561",
      rarity: "special",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/561.png",
    },
    {
      id: "6552725279",
      artId: "swu-db:6552725279",
      setCode: "ASH",
      collectorNumber: "866",
      rarity: "special",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/866.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "On Attack: You may deal 1 damage to this unit. If you do, heal 2 damage from your base.",
      trigger: { event: "attack" },
      effects: [
        {
          type: "optional",
          effects: [
            { type: "damage", target: { type: "self" }, amount: 1 },
            { type: "heal", target: { type: "base", controller: "friendly" }, amount: 2 },
          ],
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuLeiaOrganaVigilantForDanger;
